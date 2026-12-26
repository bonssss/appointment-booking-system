import type { AuthResponse, PagedResponse } from "@/types/api";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "http://localhost:5036";

const ACCESS_TOKEN_KEY = "ab_access_token";
const REFRESH_TOKEN_KEY = "ab_refresh_token";
const USER_KEY = "ab_user";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function getStoredTokens() {
  if (typeof window === "undefined") {
    return { accessToken: null, refreshToken: null };
  }
  return {
    accessToken: localStorage.getItem(ACCESS_TOKEN_KEY),
    refreshToken: localStorage.getItem(REFRESH_TOKEN_KEY),
  };
}

export function saveAuthSession(auth: AuthResponse) {
  localStorage.setItem(ACCESS_TOKEN_KEY, auth.accessToken);
  localStorage.setItem(REFRESH_TOKEN_KEY, auth.refreshToken);
  localStorage.setItem(USER_KEY, JSON.stringify(auth.user));
}

export function saveStoredUser(user: AuthResponse["user"]) {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearAuthSession() {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function getStoredUser<T>(): T | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

async function parseErrorMessage(response: Response): Promise<string> {
  try {
    const data = await response.json();
    if (typeof data?.detail === "string" && data.detail.length > 0) {
      return data.detail;
    }
    if (typeof data?.title === "string" && data.title.length > 0) {
      return data.title;
    }
    if (data?.errors && typeof data.errors === "object") {
      const firstError = Object.values(data.errors).flat()[0];
      if (typeof firstError === "string") return firstError;
    }
  } catch {
    // Fall back to HTTP status text.
  }
  return response.statusText || `Request failed (${response.status})`;
}

let refreshPromise: Promise<AuthResponse | null> | null = null;

async function performRefresh(): Promise<AuthResponse | null> {
  const { refreshToken } = getStoredTokens();
  if (!refreshToken) return null;

  try {
    const response = await fetch(`${API_BASE_URL}/api/v1/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    });

    if (!response.ok) {
      // The refresh token was rejected/revoked: the session is dead.
      if (response.status === 401 || response.status === 403) {
        clearAuthSession();
      }
      return null;
    }

    const data = (await response.json()) as AuthResponse;
    saveAuthSession(data);
    return data;
  } catch {
    // Network failure: do not clear the session.
    return null;
  }
}

/**
 * Single-flight refresh. Concurrent callers share one /auth/refresh request,
 * so parallel 401-retry flows cannot rotate the token multiple times.
 */
export function refreshAccessToken(): Promise<AuthResponse | null> {
  if (!refreshPromise) {
    refreshPromise = performRefresh().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { auth?: boolean } = {}
): Promise<T> {
  const { auth = false, headers, ...rest } = options;
  const requestHeaders = new Headers(headers);

  // For FormData the browser sets the type itself, including the part boundary.
  if (!requestHeaders.has("Content-Type") && rest.body && !(rest.body instanceof FormData)) {
    requestHeaders.set("Content-Type", "application/json");
  }

  if (auth) {
    const { accessToken } = getStoredTokens();
    if (accessToken) {
      requestHeaders.set("Authorization", `Bearer ${accessToken}`);
    }
  }

  let response = await fetch(`${API_BASE_URL}${path}`, {
    ...rest,
    headers: requestHeaders,
  });

  if (auth && response.status === 401) {
    const session = await refreshAccessToken();
    if (session) {
      requestHeaders.set("Authorization", `Bearer ${session.accessToken}`);
      response = await fetch(`${API_BASE_URL}${path}`, {
        ...rest,
        headers: requestHeaders,
      });
    }
  }

  if (!response.ok) {
    const message = await parseErrorMessage(response);
    throw new ApiError(message, response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

/** The API caps pageSize at 100, so walk every page to get the complete set. */
export async function fetchAllPages<T>(
  path: string,
  options: RequestInit & { auth?: boolean } = {}
): Promise<T[]> {
  const url = (page: number) =>
    `${path}${path.includes("?") ? "&" : "?"}page=${page}&pageSize=100`;
  const first = await apiFetch<PagedResponse<T>>(url(1), options);
  const items = [...first.items];
  for (let page = 2; page <= first.totalPages; page += 1) {
    items.push(...(await apiFetch<PagedResponse<T>>(url(page), options)).items);
  }
  return items;
}
