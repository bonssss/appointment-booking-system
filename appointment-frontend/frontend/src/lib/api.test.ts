import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiFetch, ApiError, fetchAllPages, getStoredTokens } from "@/lib/api";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

const signIn = (accessToken: string, refreshToken: string) => {
  localStorage.setItem("ab_access_token", accessToken);
  localStorage.setItem("ab_refresh_token", refreshToken);
};

/** Stands in for the API and records the calls made to it. */
function stubApi(handle: (path: string, token: string | null) => Response) {
  const calls: string[] = [];
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    const { pathname, search } = new URL(url);
    calls.push(pathname + search);
    return handle(pathname + search, new Headers(init?.headers).get("Authorization"));
  });
  return calls;
}

describe("apiFetch", () => {
  beforeEach(() => localStorage.clear());

  it("shows the API's own message", async () => {
    stubApi(() => json({ title: "Conflict", detail: "That time was just taken." }, 409));
    const error = await apiFetch("/x").catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ message: "That time was just taken.", status: 409 });
  });

  it("renews an expired session once for several requests, then retries them", async () => {
    signIn("old", "refresh-1");
    const calls = stubApi((path, token) => {
      if (path === "/api/v1/auth/refresh") {
        return json({ accessToken: "new", refreshToken: "refresh-2", expiresAtUtc: "", user: { id: 1 } });
      }
      return token === "Bearer new" ? json({ path }) : json({}, 401);
    });

    const results = await Promise.all(["/a", "/b", "/c"].map((path) => apiFetch(path, { auth: true })));

    expect(results).toEqual([{ path: "/a" }, { path: "/b" }, { path: "/c" }]);
    // Renewing twice would replay a used token, which ends every session.
    expect(calls.filter((path) => path.endsWith("/refresh"))).toHaveLength(1);
    expect(getStoredTokens()).toEqual({ accessToken: "new", refreshToken: "refresh-2" });
  });

  it("collects every page of a list", async () => {
    stubApi((path) => {
      const page = Number(new URLSearchParams(path.split("?")[1]).get("page"));
      return json({ items: [page * 10, page * 10 + 1], totalPages: 3 });
    });
    expect(await fetchAllPages("/list?status=Pending")).toEqual([10, 11, 20, 21, 30, 31]);
  });
});
