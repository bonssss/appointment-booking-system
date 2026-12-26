"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/Icon";
import { useAuth } from "@/context/AuthContext";

export interface SidebarTab {
  id: string;
  label: string;
  badge?: number;
  icon?: IconName;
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
  title,
  subtitle,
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
    <div className="animate-fade-up min-h-[calc(100vh-7.5rem)] rounded-[28px] border border-line bg-canvas p-3 shadow-[0_24px_60px_rgba(31,51,44,0.08)] sm:p-5">
      <div className="flex flex-col gap-5 lg:flex-row">
        {/* Left Sidebar */}
        <aside className="flex w-full shrink-0 flex-col justify-between rounded-2xl bg-subtle/80 p-4 lg:sticky lg:top-24 lg:self-start lg:w-64">
          <div className="space-y-6">
            {/* User Header */}
            <div className="flex items-center gap-3 px-2 pt-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-tint text-sm font-bold text-heading">
                {user?.name?.slice(0, 1).toUpperCase() ?? "A"}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">
                  {user?.name ?? "Workspace"}
                </p>
                <p className="text-[11px] font-medium text-accent">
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
                    className={`relative flex shrink-0 items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition-all duration-200 active:scale-[0.98] ${
                      active
                        ? "bg-tint font-semibold text-heading shadow-xs"
                        : "text-faint hover:bg-sunken hover:text-heading hover:shadow-xs"
                    }`}
                  >
                    {active && (
                      <span
                        aria-hidden="true"
                        className="animate-pop absolute left-1 top-1/2 h-5 w-1 -translate-y-1/2 rounded-full bg-brand"
                      />
                    )}
                    <span className="flex items-center gap-2.5">
                      {tab.icon && <Icon name={tab.icon} />}
                      {tab.label}
                    </span>
                    {tab.badge != null && tab.badge > 0 && (
                      <span
                        key={tab.badge}
                        className="animate-pop ml-2 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-white"
                      >
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Bottom Promo / Quick Action Card */}
          <div className="ui-card mt-6 hidden p-4 lg:block">
            <div className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-sunken text-xs font-bold text-accent">
              <Icon name="spark" />
            </div>
            <p className="mt-2.5 text-xs font-semibold text-ink">
              {sidebarCardTitle}
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-accent">
              {sidebarCardText}
            </p>
            <button
              type="button"
              onClick={onSidebarCardClick}
              className="mt-3 w-full rounded-xl bg-brand py-2 text-xs font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-brand-hover hover:shadow-md active:scale-[0.98]"
            >
              {sidebarCardButton}
            </button>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="min-h-[calc(100vh-10rem)] min-w-0 flex-1 space-y-5">
          {/* Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[200px] max-w-md">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs text-faint">
                <Icon name="search" className="h-3.5 w-3.5" />
              </span>
              <input
                type="search"
                value={searchValue}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="ui-input w-full rounded-full py-2 pl-9 pr-4 text-sm text-ink shadow-2xs"
              />
            </div>

            <div className="flex items-center gap-2">
              <Link
                href="/ai-assistant"
                title="AI Receptionist"
                aria-label="AI Receptionist"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-xs text-body transition-all duration-200 hover:-translate-y-0.5 hover:bg-sunken hover:shadow-md"
              >
                <Icon name="chat" />
              </Link>
              <button
                type="button"
                onClick={onQuickAction}
                title={quickActionLabel}
                aria-label={quickActionLabel}
                className="ui-btn-primary flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold"
              >
                <span>+</span>
                <span className="hidden sm:inline">{quickActionLabel}</span>
              </button>
            </div>
          </div>

          <div>
            <h1 className="text-xl font-semibold tracking-tight text-heading">{title}</h1>
            <p className="text-xs text-accent">{subtitle}</p>
          </div>

          <div key={activeTab} className="animate-fade-in space-y-5">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
