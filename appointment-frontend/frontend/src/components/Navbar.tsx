"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { openCommandPalette } from "@/components/CommandPalette";
import { Icon } from "@/components/Icon";
import { NotificationBell } from "@/components/NotificationBell";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useAuth } from "@/context/AuthContext";
import { homeForRole } from "@/lib/navigation";

export function Navbar() {
  const { user, logout, isLoading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);
  // Remember which page the menu was opened on, so navigating closes it.
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const menuOpen = menuPath === pathname;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuPath(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const handleLogout = async () => {
    setMenuPath(null);
    await logout();
    router.replace("/login");
    router.refresh();
  };

  const isCustomer = !user || user.role === "Customer";
  const links = [
    ...(isCustomer
      ? [{ href: "/providers", label: "Providers" }]
      : []),
    ...(user
      ? [{ href: homeForRole(user.role), label: isCustomer ? "My Appointments" : "Dashboard" }]
      : []),
  ];

  const linkClass = (href: string) =>
    `rounded-full px-3.5 py-1.5 text-sm font-medium transition-all duration-200 active:scale-95 ${
      pathname === href
        ? "bg-primary text-white shadow-sm"
        : "text-body hover:bg-sunken hover:text-heading"
    }`;

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-6 sm:pt-4">
      <div
        className={`mx-auto max-w-[1440px] px-3 py-2 transition-all duration-500 sm:px-5 ${
          menuOpen ? "rounded-3xl" : "rounded-full"
        } ${scrolled || menuOpen ? "landing-glass" : "border border-transparent"}`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-6">
            <Link
              href="/"
              aria-label="Appointly home"
              className="flex items-center gap-2.5 text-lg font-semibold tracking-tight text-heading"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-tint">
                <Icon name="calendar" />
              </span>
              <span>Appointly</span>
            </Link>

            <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
              {links.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={pathname === link.href ? "page" : undefined}
                  className={linkClass(link.href)}
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={openCommandPalette}
              aria-label="Open command menu"
              title="Search (Ctrl K)"
              className="flex h-9 items-center gap-2 rounded-full px-2.5 text-xs text-faint transition hover:bg-sunken hover:text-heading lg:border lg:border-line lg:bg-surface/60 lg:pl-3"
            >
              <Icon name="search" />
              <span className="hidden lg:inline">Search</span>
              <kbd className="hidden rounded-md bg-subtle px-1.5 py-0.5 text-[10px] font-semibold lg:inline">
                Ctrl K
              </kbd>
            </button>
            <ThemeToggle />

            {isLoading && !user ? (
              <span className="skeleton h-9 w-24 !rounded-full" role="status" aria-label="Checking session" />
            ) : user ? (
              <>
                <NotificationBell key={user.id} />
                <Link
                  href="/account"
                  aria-label={`Your account, ${user.name}`}
                  title="Your account"
                  className="hidden items-center gap-2.5 rounded-full p-0.5 transition hover:bg-sunken md:flex lg:pl-3"
                >
                  <span className="hidden text-right leading-tight lg:block">
                    <span className="block max-w-40 truncate text-sm font-semibold text-ink">{user.name}</span>
                    <span className="block text-xs font-medium text-accent">{user.role}</span>
                  </span>
                  <Avatar name={user.name} url={user.photoUrl} size={36} />
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="landing-glass-button hidden rounded-full px-4 py-1.5 text-sm font-semibold text-heading transition-all duration-200 hover:-translate-y-0.5 active:scale-95 md:block"
                >
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="hidden rounded-full px-4 py-1.5 text-sm font-medium text-body transition hover:bg-sunken hover:text-heading md:block"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  className="ui-btn-primary hidden rounded-full px-4 py-2 text-sm font-semibold sm:block"
                >
                  Get Started
                </Link>
              </>
            )}

            <button
              type="button"
              onClick={() => setMenuPath(menuOpen ? null : pathname)}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              className="flex h-9 w-9 items-center justify-center rounded-full text-heading transition hover:bg-sunken md:hidden"
            >
              <Icon name={menuOpen ? "close" : "menu"} className="h-5 w-5" />
            </button>
          </div>
        </div>

        {menuOpen && (
          <nav
            id="mobile-menu"
            aria-label="Mobile"
            className="animate-fade-in mt-2 flex flex-col gap-1 border-t border-line pt-3 pb-2 md:hidden"
          >
            {[
              ...links,
              ...(user
                ? []
                : [
                    { href: "/login", label: "Sign In" },
                    { href: "/register", label: "Get Started" },
                  ]),
            ].map((link) => (
              <Link
                key={link.href}
                href={link.href}
                aria-current={pathname === link.href ? "page" : undefined}
                className={`${linkClass(link.href)} !py-2.5`}
              >
                {link.label}
              </Link>
            ))}
            {user && (
              <div className="mt-1 flex items-center justify-between gap-3 border-t border-line px-3.5 pt-3">
                <Link href="/account" aria-label={`Your account, ${user.name}`} className="flex min-w-0 items-center gap-3">
                  <Avatar name={user.name} url={user.photoUrl} size={40} />
                  <span className="min-w-0 leading-tight">
                    <span className="block truncate text-sm font-semibold text-ink">{user.name}</span>
                    <span className="block text-xs font-medium text-accent">Your account</span>
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="shrink-0 rounded-full border border-line-strong px-4 py-1.5 text-sm font-semibold text-heading"
                >
                  Sign out
                </button>
              </div>
            )}
          </nav>
        )}
      </div>
    </header>
  );
}
