"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ActivityTrendChart,
  MiniSparkline,
  StatusDonutChart,
} from "@/components/DashboardCharts";
import { DashboardShell, type SidebarTab } from "@/components/DashboardShell";
import { useAuth } from "@/context/AuthContext";
import { apiFetch, ApiError } from "@/lib/api";
import type {
  PagedResponse,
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

  const loadAdminData = useCallback(async () => {
    if (!user || user.role !== "Admin") return;
    setError(null);
    try {
      const qs = search.trim()
        ? `&search=${encodeURIComponent(search.trim())}`
        : "";
      const [usersRes, provRes, catsRes] = await Promise.all([
        apiFetch<PagedResponse<UserDto>>(
          `/api/v1/admin/users?page=1&pageSize=50${qs}`,
          { auth: true }
        ),
        apiFetch<PagedResponse<ProviderProfileDto>>(
          "/api/v1/admin/providers?page=1&pageSize=50",
          { auth: true }
        ),
        apiFetch<ServiceCategoryDto[]>(
          "/api/v1/service-categories?includeInactive=true",
          { auth: true }
        ),
      ]);
      setUsers(usersRes.items);
      setProviders(provRes.items);
      setCategories(catsRes);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to load admin data."
      );
    }
  }, [user, search]);

  useEffect(() => {
    if (!authLoading && user?.role === "Admin") {
      void loadAdminData();
    }
  }, [authLoading, user, loadAdminData]);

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

  if (!authLoading && (!user || user.role !== "Admin")) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-[#eee7e4] bg-white p-10 text-center">
        <h1 className="text-xl font-semibold text-[#322214]">
          Admin access required
        </h1>
        <p className="mt-2 text-sm text-[#4e453e]">
          Sign in with an Admin account to manage users, roles, provider
          approvals, and service categories.
        </p>
        <Link
          href="/login"
          className="mt-5 inline-block rounded-full bg-[#322214] px-6 py-2.5 text-sm font-semibold text-white"
        >
          Sign In
        </Link>
      </div>
    );
  }

  const tabs: SidebarTab[] = [
    { id: "overview", label: "Overview" },
    { id: "users", label: "Users & Roles", badge: users.length },
    { id: "providers", label: "Providers", badge: providers.length },
    { id: "categories", label: "Categories", badge: categories.length },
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
      searchPlaceholder="Search users by name or email..."
      quickActionLabel="New Category"
      onQuickAction={() => setActiveTab("categories")}
      sidebarCardTitle="Role Governance"
      sidebarCardText="Assign Provider or Admin roles and approve new providers."
      sidebarCardButton="Manage Users"
      onSidebarCardClick={() => setActiveTab("users")}
    >
      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {feedback}
        </div>
      )}

      {activeTab === "overview" && (
        <div className="space-y-5">
          {/* 4 KPI Cards */}
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            {[
              { label: "Total Users", value: users.length, icon: "👥" },
              { label: "Providers", value: providers.length, icon: "✦" },
              { label: "Categories", value: categories.length, icon: "▤" },
              {
                label: "Active Accounts",
                value: users.filter((u) => u.isActive).length,
                icon: "✓",
              },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="flex items-end justify-between rounded-2xl border border-[#eee7e4] bg-white p-4 transition hover:-translate-y-0.5"
              >
                <div>
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#f3ecea] text-xs text-[#705a49]">
                    {kpi.icon}
                  </span>
                  <p className="mt-2.5 text-2xl font-bold text-[#322214]">
                    {kpi.value}
                  </p>
                  <p className="text-xs text-[#705a49]">{kpi.label}</p>
                </div>
                <MiniSparkline />
              </div>
            ))}
          </div>

          <div className="grid gap-5 xl:grid-cols-12">
            {/* Left 8 Columns: Users Quick Table */}
            <div className="space-y-5 rounded-2xl border border-[#eee7e4] bg-white p-5 xl:col-span-8">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#322214]">
                  Recent Users &amp; Role Assignment
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab("users")}
                  className="text-xs font-semibold text-[#705a49] hover:text-[#322214]"
                >
                  Manage all →
                </button>
              </div>
              <div className="space-y-2.5">
                {users.slice(0, 6).map((u) => (
                  <div
                    key={u.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#f3ecea] bg-[#fff8f5] px-4 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[#1e1b1a]">{u.name}</p>
                      <p className="text-[#705a49]">{u.email}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={u.role}
                        onChange={(e) => handleRoleChange(u.id, e.target.value)}
                        className="rounded-full border border-[#d2c4bb] bg-white px-3 py-1 font-semibold text-[#322214]"
                      >
                        <option value="Customer">Customer</option>
                        <option value="Provider">Provider</option>
                        <option value="Admin">Admin</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => handleToggleUserStatus(u)}
                        className={`rounded-full px-3 py-1 font-semibold ${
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
              <div className="rounded-2xl border border-[#eee7e4] bg-white p-5">
                <h3 className="text-sm font-semibold text-[#322214]">
                  Provider Approvals
                </h3>
                <div className="mt-3 space-y-2">
                  {providers.slice(0, 4).map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-xl bg-[#fcf8f5] px-3 py-2 text-xs"
                    >
                      <span className="font-semibold text-[#1e1b1a]">
                        {p.displayName}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleProviderApproval(p)}
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          p.isApproved
                            ? "bg-[#eadfd5] text-[#322214]"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {p.isApproved ? "Approved" : "Approve"}
                      </button>
                    </div>
                  ))}
                  {providers.length === 0 && (
                    <p className="text-xs text-[#705a49]">No providers yet.</p>
                  )}
                </div>
              </div>

              <div className="space-y-4 rounded-2xl border border-[#eee7e4] bg-white p-5">
                <h3 className="text-sm font-semibold text-[#322214]">
                  Platform Roles
                </h3>
                <StatusDonutChart
                  confirmed={customerUsers}
                  pending={providerUsers}
                  completed={adminUsers}
                />
                <ActivityTrendChart />
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === "users" && (
        <div className="space-y-2.5 rounded-2xl border border-[#eee7e4] bg-white p-6">
          <h2 className="text-lg font-semibold text-[#322214]">
            All Users &amp; Roles
          </h2>
          {users.map((u) => (
            <div
              key={u.id}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-[#eee7e4] bg-[#fff8f5] p-4 sm:flex-row sm:items-center"
            >
              <div>
                <p className="font-semibold text-[#1e1b1a]">
                  {u.name}{" "}
                  <span className="text-xs font-normal text-[#705a49]">
                    ({u.email})
                  </span>
                </p>
                <p className="text-xs text-[#4e453e]">
                  Status: {u.isActive ? "Active" : "Suspended"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={u.role}
                  onChange={(e) => handleRoleChange(u.id, e.target.value)}
                  className="rounded-full border border-[#d2c4bb] bg-white px-3 py-1.5 text-xs font-semibold text-[#322214]"
                >
                  <option value="Customer">Customer</option>
                  <option value="Provider">Provider</option>
                  <option value="Admin">Admin</option>
                </select>
                <button
                  type="button"
                  onClick={() => handleToggleUserStatus(u)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                    u.isActive
                      ? "border border-red-200 bg-red-50 text-red-700"
                      : "bg-[#322214] text-white"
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
        <div className="space-y-2.5 rounded-2xl border border-[#eee7e4] bg-white p-6">
          <h2 className="text-lg font-semibold text-[#322214]">
            Provider Approvals
          </h2>
          {providers.map((p) => (
            <div
              key={p.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-[#eee7e4] bg-[#fff8f5] p-4"
            >
              <div>
                <p className="font-semibold text-[#1e1b1a]">{p.displayName}</p>
                <p className="text-xs text-[#705a49]">{p.timeZoneId}</p>
              </div>
              <button
                type="button"
                onClick={() => handleToggleProviderApproval(p)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                  p.isApproved
                    ? "border border-amber-300 bg-amber-50 text-amber-800"
                    : "bg-[#322214] text-white"
                }`}
              >
                {p.isApproved ? "Suspend" : "Approve"}
              </button>
            </div>
          ))}
        </div>
      )}

      {activeTab === "categories" && (
        <div className="space-y-4 rounded-2xl border border-[#eee7e4] bg-white p-6">
          <h2 className="text-lg font-semibold text-[#322214]">
            Service Categories
          </h2>
          <form onSubmit={handleCreateCategory} className="grid gap-3 sm:grid-cols-3">
            <input
              required
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Category Name"
              className="rounded-2xl border border-[#d2c4bb] bg-[#fff8f5] px-4 py-2 text-sm"
            />
            <input
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              placeholder="Description (optional)"
              className="rounded-2xl border border-[#d2c4bb] bg-[#fff8f5] px-4 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-full bg-[#322214] px-5 py-2 text-xs font-semibold text-white"
            >
              Add Category
            </button>
          </form>

          <div className="space-y-2">
            {categories.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between rounded-xl bg-[#fff8f5] px-4 py-2.5 text-xs"
              >
                <span className="font-semibold text-[#1e1b1a]">
                  {c.name}{" "}
                  {!c.isActive && (
                    <span className="text-[#705a49]">(Inactive)</span>
                  )}
                </span>
                {c.isActive && (
                  <button
                    type="button"
                    onClick={() => handleDeactivateCategory(c.id)}
                    className="font-semibold text-red-700 hover:underline"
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
