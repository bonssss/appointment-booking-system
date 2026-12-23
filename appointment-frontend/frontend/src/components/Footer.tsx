"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";

export function Footer() {
  const { user } = useAuth();
  const pathname = usePathname();
  // Gate auth-dependent links so server and first client render match
  // (the session rehydrates from localStorage after mount).
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Match the post-login destination used by the login page.
  const dashboardHref =
    user?.role === "Admin"
      ? "/admin"
      : user?.role === "Provider"
        ? "/provider"
        : "/providers";

  return (
    <footer className="border-t border-white/70 bg-[#f9f2ef] py-10">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-sm text-[#4e453e] sm:flex-row sm:px-6">
        <Link
          href="/"
          aria-label="Appointly home"
          className="flex items-center gap-2 font-semibold text-[#322214]"
        >
          <span
            aria-hidden="true"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#eadfd5] text-xs font-bold text-[#322214]"
          >
            A
          </span>
          <span>Appointly</span>
        </Link>

        <p className="text-xs text-[#5f5e5b]">
          © 2026 Appointly. All rights reserved.
        </p>

        <nav aria-label="Footer" className="flex flex-wrap items-center gap-5 text-xs">
          <Link href="/providers" className="hover:text-[#322214]">
            Providers
          </Link>
          <Link href="/ai-assistant" className="hover:text-[#322214]">
            AI Assistant
          </Link>
          {mounted && user ? (
            <Link
              href={dashboardHref}
              aria-current={pathname === dashboardHref ? "page" : undefined}
              className="font-semibold text-[#322214] hover:underline"
            >
              Dashboard
            </Link>
          ) : (
            <>
              <Link href="/login" className="hover:text-[#322214]">
                Sign In
              </Link>
              <Link href="/register" className="hover:text-[#322214]">
                Create Account
              </Link>
            </>
          )}
        </nav>
      </div>
    </footer>
  );
}
