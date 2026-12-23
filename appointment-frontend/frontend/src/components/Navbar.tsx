"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";

export function Navbar() {
  const { user, logout, isLoading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const handleLogout = async () => {
    await logout();
    router.replace("/login");
    router.refresh();
  };

  const linkClass = (href: string) =>
    `rounded-full px-3.5 py-1.5 text-sm font-medium transition-all duration-200 active:scale-95 ${
      pathname === href
        ? "bg-[#322214] text-white shadow-sm"
        : "text-[#4e453e] hover:-translate-y-0.5 hover:bg-[#f3ecea] hover:text-[#322214]"
    }`;

  // Match the post-login destination used by the login page.
  const dashboardHref =
    user?.role === "Admin"
      ? "/admin"
      : user?.role === "Provider"
        ? "/provider"
        : "/providers";

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-4 pt-4 sm:px-6">
      <div
        className={`mx-auto flex max-w-[1440px] items-center justify-between rounded-full px-4 py-2.5 transition-all duration-500 sm:px-5 ${
          scrolled ? "landing-glass" : "bg-transparent"
        }`}
      >
        <div className="flex items-center gap-6">
          <Link
            href="/"
            aria-label="Appointly home"
            className="flex items-center gap-2.5 text-lg font-semibold tracking-tight text-[#322214]"
          >
            <span
              aria-hidden="true"
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#eadfd5] text-[#322214]"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="h-4 w-4"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                />
              </svg>
            </span>
            <span>Appointly</span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {(!mounted || !user || user.role === "Customer") && (
              <>
                <Link
                  href="/providers"
                  aria-current={pathname === "/providers" ? "page" : undefined}
                  className={linkClass("/providers")}
                >
                  Providers
                </Link>
                <Link
                  href="/ai-assistant"
                  aria-current={pathname === "/ai-assistant" ? "page" : undefined}
                  className={linkClass("/ai-assistant")}
                >
                  AI Assistant
                </Link>
              </>
            )}
            {mounted && user && (
              <Link
                href={dashboardHref}
                aria-current={pathname === dashboardHref ? "page" : undefined}
                className={linkClass(dashboardHref)}
              >
                Dashboard
              </Link>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          {!mounted || isLoading ? (
            <span className="animate-pulse text-xs text-[#80756d]">Checking session...</span>
          ) : user ? (
            <>
              <div className="hidden pr-2 text-right sm:block">
                <p className="text-sm font-semibold text-[#1e1b1a]">
                  {user.name}
                </p>
                <p className="text-xs font-medium text-[#705a49]">{user.role}</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="landing-glass-button rounded-full px-4 py-1.5 text-sm font-semibold text-[#322214] transition-all duration-200 hover:-translate-y-0.5 hover:bg-white hover:shadow-lg active:scale-95"
              >
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-full px-4 py-1.5 text-sm font-medium text-[#4e453e] transition hover:bg-[#f3ecea] hover:text-[#322214]"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className="landing-glass-button rounded-full px-4 py-2 text-sm font-semibold text-[#322214] transition-all duration-200 hover:-translate-y-0.5 hover:bg-white hover:shadow-lg active:scale-95"
              >
                Get Started for Free
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
