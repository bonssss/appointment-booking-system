"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { homeForRole } from "@/lib/navigation";

export function Footer() {
  const { user } = useAuth();
  const pathname = usePathname();
  const dashboardHref = homeForRole(user?.role);

  return (
    <footer className="border-t border-line bg-subtle py-10">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-sm text-body sm:flex-row sm:px-6">
        <Link
          href="/"
          aria-label="Appointly home"
          className="flex items-center gap-2 font-semibold text-heading"
        >
          <span
            aria-hidden="true"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-tint text-xs font-bold text-heading"
          >
            A
          </span>
          <span>Appointly</span>
        </Link>

        <p className="text-xs text-faint">
          © 2026 Appointly. All rights reserved.
        </p>

        <nav aria-label="Footer" className="flex flex-wrap items-center gap-5 text-xs">
          <Link href="/providers" className="hover:text-heading">
            Providers
          </Link>
          <Link href="/ai-assistant" className="hover:text-heading">
            AI Assistant
          </Link>
          <Link href="/privacy" className="hover:text-heading">
            Privacy
          </Link>
          <Link href="/terms" className="hover:text-heading">
            Terms
          </Link>
          {user ? (
            <Link
              href={dashboardHref}
              aria-current={pathname === dashboardHref ? "page" : undefined}
              className="font-semibold text-heading hover:underline"
            >
              {user.role === "Customer" ? "My Appointments" : "Dashboard"}
            </Link>
          ) : (
            <>
              <Link href="/login" className="hover:text-heading">
                Sign In
              </Link>
              <Link href="/register" className="hover:text-heading">
                Create Account
              </Link>
            </>
          )}
        </nav>
      </div>
    </footer>
  );
}
