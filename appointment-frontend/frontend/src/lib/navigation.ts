/** Landing page for each role after signing in, and for "Dashboard" links. */
export function homeForRole(role?: string | null): string {
  if (role === "Admin") return "/admin";
  if (role === "Provider") return "/provider";
  return "/appointments";
}

/** Login link that returns the visitor to `path` afterwards. */
export function loginHref(path: string): string {
  return `/login?next=${encodeURIComponent(path)}`;
}

/**
 * Where to go after signing in: the `next` query parameter when it is a safe
 * same-origin path, otherwise the role's default page.
 */
export function postLoginPath(role: string): string {
  const next = new URLSearchParams(window.location.search).get("next");
  if (next?.startsWith("/")) {
    try {
      const url = new URL(next, window.location.origin);
      if (url.origin === window.location.origin) {
        return `${url.pathname}${url.search}`;
      }
    } catch {
      // Malformed value: fall through to the default.
    }
  }
  return role === "Customer" ? "/providers" : homeForRole(role);
}
