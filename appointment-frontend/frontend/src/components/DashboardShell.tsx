"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useAuth } from "@/context/AuthContext";

export interface SidebarTab {
  id: string;
  label: string;
  badge?: number;
}

interface DashboardShellProps {
  title: string;
  subtitle: string;
  tabs: SidebarTab[];
  activeTab: string;
  onTabChange: (id: string) => void;
  searchValue: string;
  onSearchChange: (val: string) => void;
  searchPlaceholder?: string;
  quickActionLabel: string;
  onQuickAction: () => void;
  sidebarCardTitle: string;
  sidebarCardText: string;
  sidebarCardButton: string;
  onSidebarCardClick: () => void;
  children: ReactNode;
}

export function DashboardShell({
  tabs,
  activeTab,
  onTabChange,
  searchValue,
  onSearchChange,
  searchPlaceholder = "Search...",
  quickActionLabel,
  onQuickAction,
  sidebarCardTitle,
  sidebarCardText,
  sidebarCardButton,
  onSidebarCardClick,
  children,
}: DashboardShellProps) {
  const { user } = useAuth();

  return (
    <div className="animate-fade-up rounded-[28px] border border-[#eee7e4] bg-[#fcf8f5] p-3 shadow-[0_24px_60px_rgba(50,34,20,0.08)] sm:p-5">
      <div className="flex flex-col gap-5 lg:flex-row">
        {/* Left Sidebar */}
        <aside className="flex w-full shrink-0 flex-col justify-between rounded-2xl bg-[#f9f2ef]/80 p-4 lg:w-60">
          <div className="space-y-6">
            {/* User Header */}
            <div className="flex items-center gap-3 px-2 pt-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#eadfd5] text-sm font-bold text-[#322214]">
                {user?.name?.slice(0, 1).toUpperCase() ?? "A"}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[#1e1b1a]">
                  {user?.name ?? "Workspace"}
                </p>
                <p className="text-[11px] font-medium text-[#705a49]">
                  {user?.role ?? "Member"}
                </p>
              </div>
            </div>

            {/* Nav Items */}
            <nav className="flex flex-row gap-1 overflow-x-auto lg:flex-col">
              {tabs.map((tab) => {
                const active = tab.id === activeTab;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onTabChange(tab.id)}
                    aria-pressed={active}
                    className={`flex shrink-0 items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition-all hover:shadow-sm ${
                      active
                        ? "bg-[#eadfd5] font-semibold text-[#322214] shadow-xs"
                        : "text-[#5f5e5b] hover:bg-[#f3ecea] hover:text-[#322214]"
                    }`}
                  >
                    <span>{tab.label}</span>
                    {tab.badge != null && tab.badge > 0 && (
                      <span className="ml-2 rounded-full bg-[#322214] px-2 py-0.5 text-[10px] font-semibold text-white">
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Bottom Promo / Quick Action Card */}
          <div className="mt-6 hidden rounded-2xl border border-[#eee7e4] bg-white p-4 lg:block">
            <div className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#f3ecea] text-xs font-bold text-[#705a49]">
              ✦
            </div>
            <p className="mt-2.5 text-xs font-semibold text-[#1e1b1a]">
              {sidebarCardTitle}
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-[#705a49]">
              {sidebarCardText}
            </p>
            <button
              type="button"
              onClick={onSidebarCardClick}
              className="mt-3 w-full rounded-xl bg-[#8b6f56] py-2 text-xs font-semibold text-white transition hover:bg-[#705a49]"
            >
              {sidebarCardButton}
            </button>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="min-w-0 flex-1 space-y-5">
          {/* Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[200px] max-w-md">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs text-[#80756d]">
                ⌕
              </span>
              <input
                type="search"
                value={searchValue}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="w-full rounded-full border border-[#eee7e4] bg-white py-2 pl-9 pr-4 text-sm text-[#1e1b1a] shadow-2xs focus:border-[#d2c4bb] focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/notifications"
                title="Notifications"
                aria-label="Notifications"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#eee7e4] bg-white text-xs text-[#4e453e] transition hover:bg-[#f3ecea] hover:shadow-sm"
              >
                🔔
              </Link>
              <Link
                href="/ai-assistant"
                title="AI Receptionist"
                aria-label="AI Receptionist"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#eee7e4] bg-white text-xs text-[#4e453e] transition hover:bg-[#f3ecea] hover:shadow-sm"
              >
                ✉
              </Link>
              <button
                type="button"
                onClick={onQuickAction}
                title={quickActionLabel}
                aria-label={quickActionLabel}
                className="flex h-9 items-center gap-1.5 rounded-full bg-[#322214] px-4 text-xs font-semibold text-white transition hover:bg-[#4a3728] hover:shadow-lg"
              >
                <span>+</span>
                <span className="hidden sm:inline">{quickActionLabel}</span>
              </button>
            </div>
          </div>

          {children}
        </div>
      </div>
    </div>
  );
}
