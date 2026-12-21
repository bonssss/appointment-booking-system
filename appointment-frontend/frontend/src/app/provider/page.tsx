"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ActivityTrendChart,
  MiniSparkline,
  StatusDonutChart,
} from "@/components/DashboardCharts";
import { DashboardShell, type SidebarTab } from "@/components/DashboardShell";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/context/AuthContext";
import { apiFetch, ApiError } from "@/lib/api";
import type {
  AppointmentDto,
  NotificationDto,
  PagedResponse,
  ProviderProfileDto,
  ServiceCategoryDto,
  ServiceDto,
  WeeklyAvailabilityDto,
} from "@/types/api";

const DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17];

export default function ProviderPortalPage() {
  const { user, isLoading: authLoading } = useAuth();
  const [activeTab, setActiveTab] = useState("overview");
  const [search, setSearch] = useState("");
  const [calendarView, setCalendarView] = useState<"grid" | "list">("grid");
  const [selectedDayOffset, setSelectedDayOffset] = useState(0);

  const [appointments, setAppointments] = useState<AppointmentDto[]>([]);
  const [notifications, setNotifications] = useState<NotificationDto[]>([]);
  const [categories, setCategories] = useState<ServiceCategoryDto[]>([]);
  const [myServices, setMyServices] = useState<ServiceDto[]>([]);
  const [myProfile, setMyProfile] = useState<ProviderProfileDto | null>(null);

  const [displayName, setDisplayName] = useState("");
  const [description, setDescription] = useState("");
  const [address, setAddress] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [timeZoneId, setTimeZoneId] = useState("UTC");

  const [svcName, setSvcName] = useState("");
  const [svcCategoryId, setSvcCategoryId] = useState<number>(1);
  const [svcDuration, setSvcDuration] = useState<number>(30);
  const [svcPrice, setSvcPrice] = useState<string>("");

  const [availDay, setAvailDay] = useState<number>(1);
  const [availStart, setAvailStart] = useState("09:00:00");
  const [availEnd, setAvailEnd] = useState("17:00:00");

  const [blockStart, setBlockStart] = useState("");
  const [blockEnd, setBlockEnd] = useState("");
  const [blockReason, setBlockReason] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadPortalData = useCallback(async () => {
    if (!user) return;
    try {
      const [appts, cats, provs, notifs] = await Promise.all([
        apiFetch<PagedResponse<AppointmentDto>>(
          "/api/v1/provider/appointments?page=1&pageSize=50",
          { auth: true }
        ),
        apiFetch<ServiceCategoryDto[]>("/api/v1/service-categories"),
        apiFetch<PagedResponse<ProviderProfileDto>>(
          "/api/v1/providers?page=1&pageSize=100"
        ),
        apiFetch<PagedResponse<NotificationDto>>(
          "/api/v1/notifications?page=1&pageSize=5",
          { auth: true }
        ),
      ]);

      setAppointments(appts.items);
      setCategories(cats);
      setNotifications(notifs.items);
      if (cats.length > 0) setSvcCategoryId(cats[0].id);

      const mine = provs.items.find((p) => p.userId === user.id) ?? null;
      setMyProfile(mine);
      if (mine) {
        setDisplayName(mine.displayName);
        setDescription(mine.description ?? "");
        setAddress(mine.address ?? "");
        setPhoneNumber(mine.phoneNumber ?? "");
        setTimeZoneId(mine.timeZoneId);

        const svcs = await apiFetch<PagedResponse<ServiceDto>>(
          `/api/v1/services?providerId=${mine.id}&page=1&pageSize=50`
        );
        setMyServices(svcs.items);
      }
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to load provider portal."
      );
    }
  }, [user]);

  useEffect(() => {
    if (!authLoading && user && (user.role === "Provider" || user.role === "Admin")) {
      void loadPortalData();
    }
  }, [authLoading, user, loadPortalData]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      const payload = {
        displayName,
        description: description || null,
        phoneNumber: phoneNumber || null,
        address: address || null,
        timeZoneId,
      };
      if (myProfile) {
        await apiFetch<ProviderProfileDto>("/api/v1/providers/me", {
          method: "PUT",
          auth: true,
          body: JSON.stringify(payload),
        });
        setFeedback("Provider profile updated.");
      } else {
        await apiFetch<ProviderProfileDto>("/api/v1/providers/profile", {
          method: "POST",
          auth: true,
          body: JSON.stringify(payload),
        });
        setFeedback("Provider profile created.");
      }
      await loadPortalData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to save profile.");
    }
  };

  const handleCreateService = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      await apiFetch<ServiceDto>("/api/v1/services", {
        method: "POST",
        auth: true,
        body: JSON.stringify({
          serviceCategoryId: svcCategoryId,
          name: svcName,
          durationMinutes: svcDuration,
          price: svcPrice ? Number(svcPrice) : null,
        }),
      });
      setSvcName("");
      setSvcPrice("");
      setFeedback("Service published.");
      await loadPortalData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to add service.");
    }
  };

  const handleAddAvailability = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      await apiFetch<WeeklyAvailabilityDto>("/api/v1/availability", {
        method: "POST",
        auth: true,
        body: JSON.stringify({
          dayOfWeek: availDay,
          startLocalTime: availStart,
          endLocalTime: availEnd,
        }),
      });
      setFeedback(`Added weekly hours for ${DAYS[availDay]}.`);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to add availability."
      );
    }
  };

  const handleAddBlockedTime = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      await apiFetch("/api/v1/blocked-times", {
        method: "POST",
        auth: true,
        body: JSON.stringify({
          startAtUtc: new Date(blockStart).toISOString(),
          endAtUtc: new Date(blockEnd).toISOString(),
          reason: blockReason || null,
        }),
      });
      setBlockStart("");
      setBlockEnd("");
      setBlockReason("");
      setFeedback("Blocked period added.");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to add blocked time."
      );
    }
  };

  const handleAppointmentAction = async (
    id: number,
    action: "confirm" | "reject" | "complete" | "no-show" | "cancel"
  ) => {
    setError(null);
    setFeedback(null);
    try {
      await apiFetch<AppointmentDto>(`/api/v1/appointments/${id}/${action}`, {
        method: "POST",
        auth: true,
        body: JSON.stringify({ reason: null }),
      });
      setFeedback(`Appointment #${id} updated (${action}).`);
      await loadPortalData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : `Failed to ${action}.`);
    }
  };

  const filteredAppointments = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return appointments;
    return appointments.filter(
      (a) =>
        a.customerName.toLowerCase().includes(q) ||
        a.serviceNameSnapshot.toLowerCase().includes(q) ||
        a.publicReference.toLowerCase().includes(q)
    );
  }, [appointments, search]);

  const confirmedCount = appointments.filter((a) => a.status === "Confirmed").length;
  const pendingCount = appointments.filter((a) => a.status === "Pending").length;
  const completedCount = appointments.filter((a) => a.status === "Completed").length;

  const targetDateLabel = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + selectedDayOffset);
    return d.toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  }, [selectedDayOffset]);

  if (!authLoading && (!user || (user.role !== "Provider" && user.role !== "Admin"))) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-[#eee7e4] bg-white p-10 text-center">
        <h1 className="text-xl font-semibold text-[#322214]">
          Provider access required
        </h1>
        <p className="mt-2 text-sm text-[#4e453e]">
          Sign in with a Provider or Admin account to manage schedules and
          incoming appointments.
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
    { id: "overview", label: "Overview", badge: pendingCount },
    { id: "appointments", label: "Appointments", badge: appointments.length },
    { id: "services", label: "Services", badge: myServices.length },
    { id: "schedule", label: "Hours & Blocks" },
    { id: "profile", label: "Profile" },
  ];

  return (
    <DashboardShell
      title="Provider Workspace"
      subtitle="Manage your schedule, services, and bookings"
      tabs={tabs}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder="Search client, service, or ref..."
      quickActionLabel="New Service"
      onQuickAction={() => setActiveTab("services")}
      sidebarCardTitle={myProfile ? myProfile.displayName : "Setup Profile"}
      sidebarCardText={
        myProfile
          ? `Time zone: ${myProfile.timeZoneId}`
          : "Publish your provider profile to start accepting bookings."
      }
      sidebarCardButton={myProfile ? "Edit Hours" : "Create Profile"}
      onSidebarCardClick={() =>
        setActiveTab(myProfile ? "schedule" : "profile")
      }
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
              { label: "Total Bookings", value: appointments.length, icon: "📅" },
              { label: "Confirmed", value: confirmedCount, icon: "✓" },
              { label: "Pending", value: pendingCount, icon: "◷" },
              { label: "Active Services", value: myServices.length, icon: "✦" },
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

          {/* Main Asymmetric Grid */}
          <div className="grid gap-5 xl:grid-cols-12">
            {/* Left 8 Columns: Schedule Grid + Appointments Table */}
            <div className="space-y-5 xl:col-span-8">
              <div className="rounded-2xl border border-[#eee7e4] bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedDayOffset((d) => d - 1)}
                      className="rounded-full border border-[#eee7e4] px-2.5 py-1 text-xs text-[#4e453e] hover:bg-[#f3ecea]"
                    >
                      ‹
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedDayOffset((d) => d + 1)}
                      className="rounded-full border border-[#eee7e4] px-2.5 py-1 text-xs text-[#4e453e] hover:bg-[#f3ecea]"
                    >
                      ›
                    </button>
                    <span className="ml-1 rounded-full bg-[#f9f2ef] px-3 py-1 text-xs font-semibold text-[#322214]">
                      {targetDateLabel}
                    </span>
                  </div>

                  <div className="inline-flex rounded-xl bg-[#f3ecea] p-1 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setCalendarView("grid")}
                      className={`rounded-lg px-3 py-1 transition ${
                        calendarView === "grid"
                          ? "bg-[#8b6f56] text-white"
                          : "text-[#4e453e]"
                      }`}
                    >
                      Schedule
                    </button>
                    <button
                      type="button"
                      onClick={() => setCalendarView("list")}
                      className={`rounded-lg px-3 py-1 transition ${
                        calendarView === "list"
                          ? "bg-[#8b6f56] text-white"
                          : "text-[#4e453e]"
                      }`}
                    >
                      List
                    </button>
                  </div>
                </div>

                {calendarView === "grid" ? (
                  <div className="mt-4 divide-y divide-[#f3ecea]">
                    {HOURS.map((hour) => {
                      const label =
                        hour === 12
                          ? "12 PM"
                          : hour > 12
                            ? `${hour - 12} PM`
                            : `${hour} AM`;
                      const hourAppts = filteredAppointments.filter((a) => {
                        const dt = new Date(a.startAtUtc);
                        return dt.getHours() === hour;
                      });

                      return (
                        <div
                          key={hour}
                          className="flex min-h-[44px] items-center gap-4 py-1.5"
                        >
                          <span className="w-12 shrink-0 text-[11px] font-medium text-[#80756d]">
                            {label}
                          </span>
                          <div className="flex flex-1 flex-wrap gap-2">
                            {hourAppts.map((a) => (
                              <div
                                key={a.id}
                                className="flex items-center gap-2 rounded-xl border border-[#dec1ac]/60 bg-[#eadfd5]/70 px-3 py-1.5 text-xs"
                              >
                                <span className="h-2 w-2 rounded-full bg-[#322214]" />
                                <span className="font-semibold text-[#1e1b1a]">
                                  {a.serviceNameSnapshot}
                                </span>
                                <span className="text-[#4e453e]">
                                  · {a.customerName}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="mt-4 space-y-2">
                    {filteredAppointments.slice(0, 6).map((a) => (
                      <div
                        key={a.id}
                        className="flex items-center justify-between rounded-xl bg-[#fff8f5] px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-[#1e1b1a]">
                            {a.serviceNameSnapshot} · {a.customerName}
                          </p>
                          <p className="text-[#705a49]">
                            {new Date(a.startAtUtc).toLocaleString()}
                          </p>
                        </div>
                        <StatusBadge status={a.status} />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Appointments Action Table */}
              <div className="rounded-2xl border border-[#eee7e4] bg-white p-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-[#322214]">
                    Appointments
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab("appointments")}
                    className="text-xs font-semibold text-[#705a49] hover:text-[#322214]"
                  >
                    View all →
                  </button>
                </div>

                {filteredAppointments.length === 0 ? (
                  <p className="mt-4 text-xs text-[#705a49]">
                    No appointments yet.
                  </p>
                ) : (
                  <div className="mt-3 space-y-2">
                    {filteredAppointments.slice(0, 5).map((apt) => (
                      <div
                        key={apt.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#f3ecea] bg-[#fff8f5] px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <span className="font-bold text-[#705a49]">
                            {apt.publicReference}
                          </span>{" "}
                          <span className="font-semibold text-[#1e1b1a]">
                            {apt.serviceNameSnapshot}
                          </span>{" "}
                          <span className="text-[#4e453e]">
                            ({apt.customerName})
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={apt.status} />
                          {apt.status === "Pending" && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  handleAppointmentAction(apt.id, "confirm")
                                }
                                className="rounded-full bg-[#322214] px-2.5 py-1 text-[11px] font-semibold text-white"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleAppointmentAction(apt.id, "reject")
                                }
                                className="rounded-full bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700"
                              >
                                Reject
                              </button>
                            </>
                          )}
                          {apt.status === "Confirmed" && (
                            <button
                              type="button"
                              onClick={() =>
                                handleAppointmentAction(apt.id, "complete")
                              }
                              className="rounded-full bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white"
                            >
                              Complete
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right 4 Columns: Upcoming, Messages, Analytics */}
            <div className="space-y-5 xl:col-span-4">
              <div className="rounded-2xl border border-[#eee7e4] bg-white p-5">
                <h3 className="text-sm font-semibold text-[#322214]">
                  Upcoming
                </h3>
                <div className="mt-3 space-y-2.5">
                  {appointments
                    .filter(
                      (a) => a.status === "Pending" || a.status === "Confirmed"
                    )
                    .slice(0, 4)
                    .map((a) => (
                      <div
                        key={a.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-[#fcf8f5] px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#1e1b1a]">
                            {a.customerName}
                          </p>
                          <p className="text-[11px] text-[#705a49]">
                            {new Date(a.startAtUtc).toLocaleDateString()}
                          </p>
                        </div>
                        <StatusBadge status={a.status} />
                      </div>
                    ))}
                  {appointments.filter(
                    (a) => a.status === "Pending" || a.status === "Confirmed"
                  ).length === 0 && (
                    <p className="text-xs text-[#705a49]">
                      No upcoming bookings.
                    </p>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-[#eee7e4] bg-white p-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#322214]">
                    Messages
                  </h3>
                  <Link
                    href="/notifications"
                    className="text-[11px] font-semibold text-[#705a49]"
                  >
                    All
                  </Link>
                </div>
                <div className="mt-3 space-y-2.5">
                  {notifications.slice(0, 3).map((n) => (
                    <div
                      key={n.id}
                      className="rounded-xl bg-[#fcf8f5] px-3 py-2 text-xs"
                    >
                      <p className="font-semibold text-[#1e1b1a]">{n.title}</p>
                      <p className="line-clamp-1 text-[11px] text-[#4e453e]">
                        {n.message}
                      </p>
                    </div>
                  ))}
                  {notifications.length === 0 && (
                    <p className="text-xs text-[#705a49]">No alerts yet.</p>
                  )}
                </div>
              </div>

              <div className="space-y-4 rounded-2xl border border-[#eee7e4] bg-white p-5">
                <h3 className="text-sm font-semibold text-[#322214]">
                  Status Breakdown
                </h3>
                <StatusDonutChart
                  confirmed={confirmedCount}
                  pending={pendingCount}
                  completed={completedCount}
                />
                <ActivityTrendChart />
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === "appointments" && (
        <div className="space-y-3 rounded-2xl border border-[#eee7e4] bg-white p-6">
          <h2 className="text-lg font-semibold text-[#322214]">
            All Provider Appointments
          </h2>
          {filteredAppointments.map((apt) => (
            <div
              key={apt.id}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-[#eee7e4] bg-[#fff8f5] p-4 md:flex-row md:items-center"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-[#705a49]">
                    {apt.publicReference}
                  </span>
                  <StatusBadge status={apt.status} />
                </div>
                <p className="mt-1 font-semibold text-[#1e1b1a]">
                  {apt.serviceNameSnapshot} · {apt.customerName}
                </p>
                <p className="text-xs text-[#4e453e]">
                  {new Date(apt.startAtUtc).toLocaleString()} (
                  {apt.durationMinutesSnapshot} min)
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {apt.status === "Pending" && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleAppointmentAction(apt.id, "confirm")}
                      className="rounded-full bg-[#322214] px-3.5 py-1.5 text-xs font-semibold text-white"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAppointmentAction(apt.id, "reject")}
                      className="rounded-full border border-red-200 bg-red-50 px-3.5 py-1.5 text-xs font-semibold text-red-700"
                    >
                      Reject
                    </button>
                  </>
                )}
                {apt.status === "Confirmed" && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleAppointmentAction(apt.id, "complete")}
                      className="rounded-full bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white"
                    >
                      Complete
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAppointmentAction(apt.id, "no-show")}
                      className="rounded-full border border-amber-300 bg-amber-50 px-3.5 py-1.5 text-xs font-semibold text-amber-800"
                    >
                      No-Show
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAppointmentAction(apt.id, "cancel")}
                      className="rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700"
                    >
                      Cancel
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {activeTab === "services" && (
        <form
          onSubmit={handleCreateService}
          className="space-y-4 rounded-2xl border border-[#eee7e4] bg-white p-6"
        >
          <h2 className="text-lg font-semibold text-[#322214]">
            Manage Services
          </h2>
          <select
            value={svcCategoryId}
            onChange={(e) => setSvcCategoryId(Number(e.target.value))}
            className="w-full rounded-2xl border border-[#d2c4bb] bg-[#fff8f5] px-4 py-2.5 text-sm"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            required
            value={svcName}
            onChange={(e) => setSvcName(e.target.value)}
            placeholder="Service Name (e.g. Initial Consultation)"
            className="w-full rounded-2xl border border-[#d2c4bb] bg-[#fff8f5] px-4 py-2.5 text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              min={5}
              max={480}
              required
              value={svcDuration}
              onChange={(e) => setSvcDuration(Number(e.target.value))}
              className="rounded-2xl border border-[#d2c4bb] bg-[#fff8f5] px-4 py-2.5 text-sm"
            />
            <input
              type="number"
              min={0}
              step="0.01"
              value={svcPrice}
              onChange={(e) => setSvcPrice(e.target.value)}
              placeholder="Price (optional)"
              className="rounded-2xl border border-[#d2c4bb] bg-[#fff8f5] px-4 py-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            className="rounded-full bg-[#322214] px-6 py-2.5 text-sm font-semibold text-white"
          >
            Publish Service
          </button>

          {myServices.length > 0 && (
            <div className="space-y-2 pt-3">
              {myServices.map((s) => (
                <div
                  key={s.id}
                  className="flex justify-between rounded-xl bg-[#fff8f5] px-4 py-2.5 text-sm"
                >
                  <span className="font-semibold">{s.name}</span>
                  <span className="text-[#705a49]">
                    {s.durationMinutes} min ·{" "}
                    {s.price != null ? `$${s.price}` : "Free"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </form>
      )}

      {activeTab === "schedule" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <form
            onSubmit={handleAddAvailability}
            className="space-y-4 rounded-2xl border border-[#eee7e4] bg-white p-6"
          >
            <h2 className="text-lg font-semibold text-[#322214]">
              Add Weekly Availability
            </h2>
            <select
              value={availDay}
              onChange={(e) => setAvailDay(Number(e.target.value))}
              className="w-full rounded-2xl border border-[#d2c4bb] bg-[#fff8f5] px-4 py-2.5 text-sm"
            >
              {DAYS.map((day, idx) => (
                <option key={day} value={idx}>
                  {day}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                value={availStart}
                onChange={(e) => setAvailStart(e.target.value)}
                className="rounded-2xl border border-[#d2c4bb] bg-[#fff8f5] px-4 py-2.5 text-sm"
              />
              <input
                required
                value={availEnd}
                onChange={(e) => setAvailEnd(e.target.value)}
                className="rounded-2xl border border-[#d2c4bb] bg-[#fff8f5] px-4 py-2.5 text-sm"
              />
            </div>
            <button
              type="submit"
              className="rounded-full bg-[#322214] px-6 py-2.5 text-sm font-semibold text-white"
            >
              Add Working Hours
            </button>
          </form>

          <form
            onSubmit={handleAddBlockedTime}
            className="space-y-4 rounded-2xl border border-[#eee7e4] bg-white p-6"
          >
            <h2 className="text-lg font-semibold text-[#322214]">
              Block Time Off
            </h2>
            <input
              type="datetime-local"
              required
              value={blockStart}
              onChange={(e) => setBlockStart(e.target.value)}
              className="w-full rounded-2xl border border-[#d2c4bb] bg-[#fff8f5] px-4 py-2.5 text-sm"
            />
            <input
              type="datetime-local"
              required
              value={blockEnd}
              onChange={(e) => setBlockEnd(e.target.value)}
              className="w-full rounded-2xl border border-[#d2c4bb] bg-[#fff8f5] px-4 py-2.5 text-sm"
            />
            <input
              value={blockReason}
              onChange={(e) => setBlockReason(e.target.value)}
              placeholder="Reason (optional)"
              className="w-full rounded-2xl border border-[#d2c4bb] bg-[#fff8f5] px-4 py-2.5 text-sm"
            />
            <button
              type="submit"
              className="rounded-full bg-[#322214] px-6 py-2.5 text-sm font-semibold text-white"
            >
              Block Period
            </button>
          </form>
        </div>
      )}

      {activeTab === "profile" && (
        <form
          onSubmit={handleSaveProfile}
          className="max-w-xl space-y-4 rounded-2xl border border-[#eee7e4] bg-white p-6"
        >
          <h2 className="text-lg font-semibold text-[#322214]">
            {myProfile ? "Update Provider Profile" : "Create Provider Profile"}
          </h2>
          <input
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Business / Display Name"
            className="w-full rounded-2xl border border-[#d2c4bb] bg-[#fff8f5] px-4 py-2.5 text-sm"
          />
          <input
            required
            value={timeZoneId}
            onChange={(e) => setTimeZoneId(e.target.value)}
            placeholder="TimeZoneId (e.g. UTC, Africa/Addis_Ababa)"
            className="w-full rounded-2xl border border-[#d2c4bb] bg-[#fff8f5] px-4 py-2.5 text-sm"
          />
          <input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Address"
            className="w-full rounded-2xl border border-[#d2c4bb] bg-[#fff8f5] px-4 py-2.5 text-sm"
          />
          <input
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            placeholder="Phone Number"
            className="w-full rounded-2xl border border-[#d2c4bb] bg-[#fff8f5] px-4 py-2.5 text-sm"
          />
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description"
            className="w-full rounded-2xl border border-[#d2c4bb] bg-[#fff8f5] px-4 py-2.5 text-sm"
          />
          <button
            type="submit"
            className="rounded-full bg-[#322214] px-6 py-2.5 text-sm font-semibold text-white"
          >
            {myProfile ? "Save Profile" : "Create Profile"}
          </button>
        </form>
      )}
    </DashboardShell>
  );
}
