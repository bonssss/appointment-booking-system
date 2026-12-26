"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ActivityTrendChart,
  buildDailyTrend,
  MiniSparkline,
  StatusDonutChart,
} from "@/components/DashboardCharts";
import { CountUp } from "@/components/CountUp";
import { DashboardShell, type SidebarTab } from "@/components/DashboardShell";
import { AdminActivity } from "@/components/admin/AdminActivity";
import { ReviewModeration } from "@/components/admin/ReviewModeration";
import { useAuth } from "@/context/AuthContext";
import { Icon, type IconName } from "@/components/Icon";
import { apiFetch, ApiError, fetchAllPages } from "@/lib/api";
import { loginHref } from "@/lib/navigation";
import type {
  ProviderProfileDto,
  ServiceCategoryDto,
  UserDto,
} from "@/types/api";

export default function AdminPortalPage() {
  const { user, isLoading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState("overview");
  const [search, setSearch] = useState("");

  const [users, setUsers] = useState<UserDto[]>([]);
  const [providers, setProviders] = useState<ProviderProfileDto[]>([]);
  const [categories, setCategories] = useState<ServiceCategoryDto[]>([]);

  const [catName, setCatName] = useState("");
  const [catDesc, setCatDesc] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [dataLoading, setDataLoading] = useState(true);

  const isAdmin = user?.role === "Admin";

  const loadAdminData = useCallback((): Promise<void> => {
    if (!isAdmin) return Promise.resolve();
    // Load complete lists so totals are right and searching is instant.
    return Promise.all([
      fetchAllPages<UserDto>("/api/v1/admin/users", { auth: true }),
      fetchAllPages<ProviderProfileDto>("/api/v1/admin/providers", { auth: true }),
      apiFetch<ServiceCategoryDto[]>(
        "/api/v1/service-categories?includeInactive=true",
        { auth: true }
      ),
    ])
      .then(([allUsers, allProviders, allCategories]) => {
        setUsers(allUsers);
        setProviders(allProviders);
        setCategories(allCategories);
      })
      .catch((err) => {
        setError(
          err instanceof ApiError ? err.message : "Failed to load admin data."
        );
      })
      .finally(() => setDataLoading(false));
  }, [isAdmin]);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  // Search narrows the lists only; KPIs and charts always describe everything.
  const query = search.trim().toLowerCase();
  const matches = (...fields: (string | null | undefined)[]) =>
    !query || fields.some((field) => field?.toLowerCase().includes(query));
  const shownUsers = users.filter((u) => matches(u.name, u.email));
  const shownProviders = providers
    .filter((p) => matches(p.displayName, p.address, p.timeZoneId))
    // Applications waiting for a decision come first.
    .sort((a, b) => Number(a.isApproved) - Number(b.isApproved));
  const shownCategories = categories.filter((c) => matches(c.name, c.description));
  const awaitingApproval = providers.filter((p) => !p.isApproved).length;

  const handleRoleChange = async (userId: number, role: string) => {
    setError(null);
    setFeedback(null);
    try {
      const updated = await apiFetch<UserDto>(
        `/api/v1/admin/users/${userId}/role`,
        {
          method: "PATCH",
          auth: true,
          body: JSON.stringify({ role }),
        }
      );
      setUsers((prev) => prev.map((u) => (u.id === userId ? updated : u)));
      setFeedback(`Updated ${updated.email} role to ${updated.role}.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update role.");
    }
  };

  const handleToggleUserStatus = async (u: UserDto) => {
    if (
      u.isActive &&
      !window.confirm(`Suspend ${u.email}? They will no longer be able to sign in.`)
    ) {
      return;
    }
    setError(null);
    setFeedback(null);
    try {
      const updated = await apiFetch<UserDto>(
        `/api/v1/admin/users/${u.id}/status`,
        {
          method: "PATCH",
          auth: true,
          body: JSON.stringify({ isActive: !u.isActive }),
        }
      );
      setUsers((prev) => prev.map((x) => (x.id === u.id ? updated : x)));
      setFeedback(
        `${updated.email} is now ${updated.isActive ? "active" : "suspended"}.`
      );
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to update user status."
      );
    }
  };

  const handleToggleProviderApproval = async (p: ProviderProfileDto) => {
    if (
      p.isApproved &&
      !window.confirm(`Suspend approval for ${p.displayName}?`)
    ) {
      return;
    }
    setError(null);
    setFeedback(null);
    try {
      const updated = await apiFetch<ProviderProfileDto>(
        `/api/v1/admin/providers/${p.id}/approval`,
        {
          method: "PATCH",
          auth: true,
          body: JSON.stringify({ isApproved: !p.isApproved }),
        }
      );
      setProviders((prev) => prev.map((x) => (x.id === p.id ? updated : x)));
      setFeedback(
        `Provider ${updated.displayName} ${
          updated.isApproved ? "approved" : "suspended"
        }.`
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to update provider approval."
      );
    }
  };

  const handleCreateCategory = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      await apiFetch<ServiceCategoryDto>("/api/v1/service-categories", {
        method: "POST",
        auth: true,
        body: JSON.stringify({
          name: catName,
          description: catDesc || null,
        }),
      });
      setCatName("");
      setCatDesc("");
      setFeedback("Service category created.");
      await loadAdminData();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to create category."
      );
    }
  };

  const handleDeactivateCategory = async (id: number) => {
    if (
      !window.confirm(
        "Deactivate this service category? Providers can no longer publish services in it."
      )
    ) {
      return;
    }
    setError(null);
    setFeedback(null);
    try {
      await apiFetch<void>(`/api/v1/service-categories/${id}`, {
        method: "DELETE",
        auth: true,
      });
      setFeedback("Service category deactivated.");
      await loadAdminData();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to deactivate category."
      );
    }
  };

  const customerUsers = useMemo(
    () => users.filter((u) => u.role === "Customer").length,
    [users]
  );
  const providerUsers = useMemo(
    () => users.filter((u) => u.role === "Provider").length,
    [users]
  );
  const adminUsers = useMemo(
    () => users.filter((u) => u.role === "Admin").length,
    [users]
  );

  // Real series: daily account registrations, provider profiles and active accounts.
  const registrationTrend = useMemo(
    () => buildDailyTrend(users.map((u) => u.createdAtUtc)),
    [users]
  );
  const providerTrend = useMemo(
    () => buildDailyTrend(providers.map((p) => p.createdAtUtc)),
    [providers]
  );
  const activeTrend = useMemo(
    () =>
      buildDailyTrend(
        users.filter((u) => u.isActive).map((u) => u.createdAtUtc)
      ),
    [users]
  );

  const portalLoading = authLoading || dataLoading;

  if (!authLoading && (!user || user.role !== "Admin")) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-line bg-surface p-10 text-center">
        <h1 className="text-xl font-semibold text-heading">
          Admin access required
        </h1>
        <p className="mt-2 text-sm text-body">
          Sign in with an Admin account to manage users, roles, provider
          approvals, and service categories.
        </p>
        <Link
          href={loginHref("/admin")}
          className="mt-5 inline-block rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white"
        >
          Sign In
        </Link>
      </div>
    );
  }

  const tabs: SidebarTab[] = [
    { id: "overview", label: "Overview", icon: "grid" },
    { id: "users", label: "Users & Roles", icon: "users", badge: users.length },
    { id: "providers", label: "Providers", icon: "shield", badge: awaitingApproval },
    { id: "categories", label: "Categories", icon: "briefcase", badge: categories.length },
    { id: "reviews", label: "Reviews", icon: "chat" },
    { id: "activity", label: "Activity", icon: "clock" },
  ];

  return (
    <DashboardShell
      title="Admin Workspace"
      subtitle="Platform governance, roles & categories"
      tabs={tabs}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search users, providers, reviews..."
      quickActionLabel="New Category"
      onQuickAction={() => setActiveTab("categories")}
      sidebarCardTitle="Role Governance"
      sidebarCardText="Assign Provider or Admin roles and approve new providers."
      sidebarCardButton="Manage Users"
      onSidebarCardClick={() => setActiveTab("users")}
    >
      {error && (
        <div
          role="alert"
          className="animate-fade-in rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}
      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className="animate-pop rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          {feedback}
        </div>
      )}

      {activeTab === "overview" && (
        <div className="space-y-5">
          {/* 4 KPI Cards */}
          {portalLoading ? (
            <div className="grid grid-cols-2 gap-4 xl:grid-cols-4" aria-label="Loading summary">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-28 animate-pulse rounded-2xl border border-line bg-surface p-4"
                >
                  <div className="h-8 w-8 animate-pulse rounded-xl bg-sunken" />
                  <div className="mt-3 h-7 w-12 animate-pulse rounded bg-sunken" />
                  <div className="mt-2 h-3 w-20 animate-pulse rounded bg-sunken" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
              {[
                {
                  label: "Total Users",
                  value: users.length,
                  icon: "users" as IconName,
                  points: registrationTrend.map((point) => point.value),
                },
                {
                  label: "Providers",
                  value: providers.length,
                  icon: "briefcase" as IconName,
                  points: providerTrend.map((point) => point.value),
                },
                {
                  label: "Categories",
                  value: categories.length,
                  icon: "grid" as IconName,
                  points: [] as number[],
                },
                {
                  label: "Active Accounts",
                  value: users.filter((u) => u.isActive).length,
                  icon: "check" as IconName,
                  points: activeTrend.map((point) => point.value),
                },
              ].map((kpi, index) => (
                <div
                  key={kpi.label}
                  style={{ animationDelay: `${index * 60}ms` }}
                  className="animate-fade-up flex items-end justify-between rounded-2xl border border-line bg-surface p-4 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg"
                >
                  <div>
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-sunken text-xs text-accent">
                      <Icon name={kpi.icon} />
                    </span>
                    <p className="mt-2.5 text-2xl font-bold text-heading">
                      <CountUp value={kpi.value} />
                    </p>
                    <p className="text-xs text-accent">{kpi.label}</p>
                  </div>
                  <MiniSparkline points={kpi.points} />
                </div>
              ))}
            </div>
          )}

          <div className="grid gap-5 xl:grid-cols-12">
            {/* Left 8 Columns: Users Quick Table */}
            <div className="space-y-5 rounded-2xl border border-line bg-surface p-5 xl:col-span-8">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-heading">
                  Recent Users &amp; Role Assignment
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab("users")}
                  className="text-xs font-semibold text-accent hover:text-heading"
                >
                  Manage all →
                </button>
              </div>
              <div className="space-y-2.5">
                {shownUsers.slice(0, 6).map((u, index) => (
                  <div
                    key={u.id}
                    style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }}
                    className="animate-fade-up flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-canvas px-4 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-ink">{u.name}</p>
                      <p className="text-accent">{u.email}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        aria-label={`Role for ${u.name}`}
                        value={u.role}
                        onChange={(e) => handleRoleChange(u.id, e.target.value)}
                        className="rounded-full border border-line-strong bg-surface px-3 py-1 font-semibold text-heading"
                      >
                        <option value="Customer">Customer</option>
                        <option value="Provider">Provider</option>
                        <option value="Admin">Admin</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => handleToggleUserStatus(u)}
                        aria-label={
                          u.isActive
                            ? `Suspend ${u.email}`
                            : `Activate ${u.email}`
                        }
                        className={`rounded-full px-3 py-1 font-semibold transition hover:shadow-sm ${
                          u.isActive
                            ? "bg-emerald-50 text-emerald-800"
                            : "bg-red-50 text-red-700"
                        }`}
                      >
                        {u.isActive ? "Active" : "Suspended"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right 4 Columns: Providers & Role Breakdown */}
            <div className="space-y-5 xl:col-span-4">
              <div className="rounded-2xl border border-line bg-surface p-5">
                <h3 className="text-sm font-semibold text-heading">
                  Provider Approvals
                </h3>
                <div className="mt-3 space-y-2">
                  {shownProviders.slice(0, 4).map((p, index) => (
                    <div
                      key={p.id}
                      style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }}
                      className="animate-fade-up flex items-center justify-between rounded-xl bg-canvas px-3 py-2 text-xs"
                    >
                      <span className="font-semibold text-ink">
                        {p.displayName}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleProviderApproval(p)}
                        aria-label={
                          p.isApproved
                            ? `Suspend approval for ${p.displayName}`
                            : `Approve ${p.displayName}`
                        }
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition hover:shadow-sm ${
                          p.isApproved
                            ? "bg-tint text-heading"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {p.isApproved ? "Approved" : "Approve"}
                      </button>
                    </div>
                  ))}
                  {providers.length === 0 && (
                    <p className="text-xs text-accent">No providers yet.</p>
                  )}
                </div>
              </div>

              <div className="space-y-4 rounded-2xl border border-line bg-surface p-5">
                <h3 className="text-sm font-semibold text-heading">
                  Platform Roles
                </h3>
                <StatusDonutChart
                  data={[
                    {
                      label: "Customers",
                      value: customerUsers,
                      color: "var(--color-brand)",
                    },
                    {
                      label: "Providers",
                      value: providerUsers,
                      color: "var(--color-mint)",
                    },
                    { label: "Admins", value: adminUsers, color: "var(--color-heading)" },
                  ]}
                />
                <ActivityTrendChart data={registrationTrend} />
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === "users" && (
        <div className="space-y-2.5 rounded-2xl border border-line bg-surface p-6">
          <h2 className="text-lg font-semibold text-heading">
            All Users &amp; Roles
          </h2>
          {shownUsers.map((u, index) => (
            <div
              key={u.id}
              style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }}
              className="animate-fade-up flex flex-col justify-between gap-3 rounded-2xl border border-line bg-canvas p-4 transition-all duration-300 hover:shadow-lg sm:flex-row sm:items-center"
            >
              <div>
                <p className="font-semibold text-ink">
                  {u.name}{" "}
                  <span className="text-xs font-normal text-accent">
                    ({u.email})
                  </span>
                </p>
                <p className="text-xs text-body">
                  Status: {u.isActive ? "Active" : "Suspended"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label={`Role for ${u.name}`}
                  value={u.role}
                  onChange={(e) => handleRoleChange(u.id, e.target.value)}
                  className="rounded-full border border-line-strong bg-surface px-3 py-1.5 text-xs font-semibold text-heading"
                >
                  <option value="Customer">Customer</option>
                  <option value="Provider">Provider</option>
                  <option value="Admin">Admin</option>
                </select>
                <button
                  type="button"
                  onClick={() => handleToggleUserStatus(u)}
                  aria-label={u.isActive ? `Suspend ${u.email}` : `Activate ${u.email}`}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition hover:shadow-lg ${
                    u.isActive
                      ? "border border-red-200 bg-red-50 text-red-700"
                      : "bg-primary text-white"
                  }`}
                >
                  {u.isActive ? "Suspend" : "Activate"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === "providers" && (
        <div className="space-y-2.5 rounded-2xl border border-line bg-surface p-6">
          <h2 className="text-lg font-semibold text-heading">
            Provider Approvals
          </h2>
          {shownProviders.map((p, index) => (
            <div
              key={p.id}
              style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }}
              className="animate-fade-up flex items-center justify-between gap-3 rounded-2xl border border-line bg-canvas p-4 transition-all duration-300 hover:shadow-lg"
            >
              <div>
                <p className="font-semibold text-ink">{p.displayName}</p>
                <p className="text-xs text-accent">{p.timeZoneId}</p>
              </div>
              <button
                type="button"
                onClick={() => handleToggleProviderApproval(p)}
                aria-label={
                  p.isApproved
                    ? `Suspend approval for ${p.displayName}`
                    : `Approve ${p.displayName}`
                }
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition hover:shadow-lg ${
                  p.isApproved
                    ? "border border-amber-300 bg-amber-50 text-amber-800"
                    : "bg-primary text-white"
                }`}
              >
                {p.isApproved ? "Suspend" : "Approve"}
              </button>
            </div>
          ))}
        </div>
      )}

      {activeTab === "reviews" && <ReviewModeration search={search} />}
      {activeTab === "activity" && <AdminActivity />}

      {activeTab === "categories" && (
        <div className="space-y-4 rounded-2xl border border-line bg-surface p-6">
          <h2 className="text-lg font-semibold text-heading">
            Service Categories
          </h2>
          <form onSubmit={handleCreateCategory} className="grid gap-3 sm:grid-cols-3">
            <input
              required
              aria-label="Category name"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Category Name"
              className="rounded-2xl border border-line-strong bg-canvas px-4 py-2 text-sm"
            />
            <input
              aria-label="Category description (optional)"
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              placeholder="Description (optional)"
              className="rounded-2xl border border-line-strong bg-canvas px-4 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-full bg-primary px-5 py-2 text-xs font-semibold text-white"
            >
              Add Category
            </button>
          </form>

          <div className="space-y-2">
            {shownCategories.map((c, index) => (
              <div
                key={c.id}
                style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }}
                className="animate-fade-up flex items-center justify-between rounded-xl bg-canvas px-4 py-2.5 text-xs"
              >
                <span className="font-semibold text-ink">
                  {c.name}{" "}
                  {!c.isActive && (
                    <span className="text-accent">(Inactive)</span>
                  )}
                </span>
                {c.isActive && (
                  <button
                    type="button"
                    onClick={() => handleDeactivateCategory(c.id)}
                    aria-label={`Deactivate ${c.name}`}
                    className="font-semibold text-red-700 transition hover:underline hover:text-red-900"
                  >
                    Deactivate
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
