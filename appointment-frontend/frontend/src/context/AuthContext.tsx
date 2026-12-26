"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  ApiError,
  apiFetch,
  clearAuthSession,
  getStoredTokens,
  getStoredUser,
  refreshAccessToken,
  saveAuthSession,
  saveStoredUser,
} from "@/lib/api";
import { useHydrated } from "@/lib/hooks";
import type { AuthResponse, RegisterResponse, UserDto } from "@/types/api";

interface AuthContextValue {
  user: UserDto | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<UserDto>;
  loginWithGoogle: (idToken: string) => Promise<{ user: UserDto; isNewUser: boolean }>;
  completeGoogleRole: (idToken: string, role: "Customer" | "Provider") => Promise<UserDto>;
  register: (
    name: string,
    email: string,
    password: string,
    role?: "Customer" | "Provider"
  ) => Promise<RegisterResponse>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  /** Incremented on logout so auth forms can remount cleanly. */
  sessionEpoch: number;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionEpoch, setSessionEpoch] = useState(0);

  const refreshUser = useCallback(async () => {
    const { accessToken } = getStoredTokens();
    if (!accessToken) {
      setUser(null);
      setIsLoading(false);
      return;
    }

    try {
      const me = await apiFetch<UserDto>("/api/v1/users/me", { auth: true });
      saveStoredUser(me);
      setUser(me);
    } catch (err) {
      // Only a rejected session (401/403) means we must drop the local user.
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        clearAuthSession();
        setUser(null);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const cached = getStoredUser<UserDto>();
    if (cached) {
      // localStorage is unavailable during SSR, so the cached session can only be
      // restored after hydration.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setUser(cached);
    }
    void refreshUser();
  }, [refreshUser]);

  const login = useCallback(async (email: string, password: string) => {
    const auth = await apiFetch<AuthResponse>("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    saveAuthSession(auth);
    setUser(auth.user);
    return auth.user;
  }, []);

  const loginWithGoogle = useCallback(async (idToken: string) => {
    const auth = await apiFetch<AuthResponse>("/api/v1/auth/google", {
      method: "POST",
      body: JSON.stringify({ idToken }),
    });
    saveAuthSession(auth);
    setUser(auth.user);
    return { user: auth.user, isNewUser: auth.isNewUser };
  }, []);

  const completeGoogleRole = useCallback(
    async (idToken: string, role: "Customer" | "Provider") => {
      const auth = await apiFetch<AuthResponse>("/api/v1/auth/google/role", {
        method: "POST",
        body: JSON.stringify({ idToken, role }),
      });
      saveAuthSession(auth);
      setUser(auth.user);
      return auth.user;
    },
    []
  );

  const register = useCallback(
    async (name: string, email: string, password: string, role: "Customer" | "Provider" = "Customer") => {
      return apiFetch<RegisterResponse>("/api/v1/auth/register", {
        method: "POST",
        body: JSON.stringify({ name, email, password, role }),
      });
    },
    []
  );

  const logout = useCallback(async () => {
    // Make sure the stored refresh token is the current one (rotation may
    // have happened) before revoking it.
    await refreshAccessToken();
    const { refreshToken } = getStoredTokens();
    if (refreshToken) {
      try {
        await apiFetch<void>("/api/v1/auth/logout", {
          method: "POST",
          auth: true,
          body: JSON.stringify({ refreshToken }),
        });
      } catch {
        // Ignore logout network failures and clear local session anyway.
      }
    }
    clearAuthSession();
    setUser(null);
    setSessionEpoch((epoch) => epoch + 1);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, isLoading, login, loginWithGoogle, completeGoogleRole, register, logout, refreshUser, sessionEpoch }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  const hydrated = useHydrated();
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  // Suspense boundaries hydrate after the provider may already have restored the
  // session. Report "loading" until this component has hydrated, so its first
  // render always matches the signed-out HTML from the server.
  return hydrated ? ctx : { ...ctx, user: null, isLoading: true };
}
