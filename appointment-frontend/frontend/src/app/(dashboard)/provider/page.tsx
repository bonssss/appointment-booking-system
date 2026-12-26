"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ActivityTrendChart,
  buildDailyTrend,
  MiniSparkline,
  StatusDonutChart,
} from "@/components/DashboardCharts";
import { Avatar } from "@/components/Avatar";
import { CountUp } from "@/components/CountUp";
import { DashboardShell, type SidebarTab } from "@/components/DashboardShell";
import { Icon, type IconName } from "@/components/Icon";
import { ImagePicker } from "@/components/ImagePicker";
import { StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/context/AuthContext";
import { apiFetch, ApiError, fetchAllPages } from "@/lib/api";
import { formatDateTime, formatPrice, zonedToUtcIso } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { removeImage, uploadImage } from "@/lib/images";
import { loginHref } from "@/lib/navigation";
import { formatNotice } from "@/lib/policy";
import type {
  AppointmentDto,
  NotificationDto,
  PagedResponse,
  ProviderProfileDto,
  ProviderScheduleDto,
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

/** Hours always shown on the day grid; it stretches to fit earlier or later bookings. */
const GRID_START = 8;
const GRID_END = 17;

/** Statuses that occupy (or occupied) a place in the provider's day. */
const ON_CALENDAR = new Set(["Pending", "Confirmed", "Completed", "NoShow"]);

/** Validate a time zone; return null for missing/invalid ids so callers fall back. */
/** The choices plus the saved value, which may have been set through the API. */
const withCurrent = (choices: number[], current: number) =>
  [...new Set([...choices, current])].sort((a, b) => a - b);

function safeTimeZone(timeZoneId?: string | null): string | null {
  if (!timeZoneId) return null;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timeZoneId });
    return timeZoneId;
  } catch {
    return null;
  }
}

/** Calendar date (yyyy-mm-dd) of an instant in the requested zone (or local). */
function dateKeyInZone(date: Date, timeZoneId: string | null): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timeZoneId ?? undefined,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (type: string) =>
    parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

/** "HH:mm" for time inputs and labels, from a serialized "09:00:00". */
function timeInputValue(value: string | null | undefined): string {
  return value?.match(/^\d{2}:\d{2}/)?.[0] ?? "09:00";
}

/** The API's TimeSpan fields need seconds; time inputs omit them. */
const withSeconds = (value: string) => (value.length === 5 ? `${value}:00` : value);

/** Hour (0-23) of an instant in the requested zone (or local). */
function hourInZone(date: Date, timeZoneId: string | null): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timeZoneId ?? undefined,
    hour: "numeric",
    hour12: false,
  }).formatToParts(date);
  const value = parts.find((item) => item.type === "hour")?.value;
  const hour = value == null ? Number.NaN : Number(value);
  if (!Number.isFinite(hour)) return date.getHours();
  // Some locales report 24 for midnight.
  return hour === 24 ? 0 : hour;
}

const PROVIDER_PHOTO_PATH = "/api/v1/providers/me/photo";
const serviceImagePath = (id: number) => `/api/v1/services/${id}/image`;

const ACTION_FEEDBACK = {
  confirm: "Appointment confirmed. The customer has been notified.",
  reject: "Request declined. The customer has been notified.",
  complete: "Appointment marked as completed.",
  "no-show": "Appointment marked as a no-show.",
  cancel: "Appointment cancelled. The customer has been notified.",
};

async function fetchPortal() {
  const [appointments, categories, notifications, profile] = await Promise.all([
    // Every page, so the KPIs and calendar are right beyond the first 100 bookings.
    fetchAllPages<AppointmentDto>("/api/v1/provider/appointments", { auth: true }),
    apiFetch<ServiceCategoryDto[]>("/api/v1/service-categories"),
    apiFetch<PagedResponse<NotificationDto>>(
      "/api/v1/notifications?page=1&pageSize=5",
      { auth: true }
    ),
    // A 404 simply means the user has not created a profile yet.
    apiFetch<ProviderProfileDto>("/api/v1/providers/me", { auth: true }).catch((err) => {
      if (err instanceof ApiError && err.status === 404) return null;
      throw err;
    }),
  ]);

  const [services, schedule] = profile
    ? await Promise.all([
        fetchAllPages<ServiceDto>(`/api/v1/services?providerId=${profile.id}`, { auth: true }),
        // Schedule is supplementary; the rest of the portal works without it.
        apiFetch<ProviderScheduleDto>(`/api/v1/providers/${profile.id}/availability`, {
          auth: true,
        }).catch(() => null),
      ])
    : [[] as ServiceDto[], null];

  return { appointments, categories, notifications: notifications.items, profile, services, schedule };
}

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
  const [schedule, setSchedule] = useState<ProviderScheduleDto | null>(null);

  // Service edit state
  const [editingServiceId, setEditingServiceId] = useState<number | null>(null);
  const [editSvcCategoryId, setEditSvcCategoryId] = useState<number>(1);
  const [editSvcName, setEditSvcName] = useState("");
  const [editSvcDuration, setEditSvcDuration] = useState<number>(30);
  const [editSvcPrice, setEditSvcPrice] = useState("");
  const [editSvcDescription, setEditSvcDescription] = useState("");

  // Availability edit state
  const [editingAvailId, setEditingAvailId] = useState<number | null>(null);
  const [editingAvail, setEditingAvail] = useState<WeeklyAvailabilityDto | null>(null);
  const [editAvailDay, setEditAvailDay] = useState<number>(1);
  const [editAvailStart, setEditAvailStart] = useState("09:00");
  const [editAvailEnd, setEditAvailEnd] = useState("17:00");

  const [displayName, setDisplayName] = useState("");
  const [description, setDescription] = useState("");
  const [address, setAddress] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [timeZoneId, setTimeZoneId] = useState("UTC");
  const [bufferMinutes, setBufferMinutes] = useState(0);
  const [noticeHours, setNoticeHours] = useState(0);

  const [svcName, setSvcName] = useState("");
  const [svcCategoryId, setSvcCategoryId] = useState<number>(1);
  const [svcDuration, setSvcDuration] = useState<number>(30);
  const [svcPrice, setSvcPrice] = useState<string>("");
  const [svcDescription, setSvcDescription] = useState("");
  const [newServiceImage, setNewServiceImage] = useState<{ image: Blob; preview: string } | null>(null);

  const [availDay, setAvailDay] = useState<number>(1);
  const [availStart, setAvailStart] = useState("09:00");
  const [availEnd, setAvailEnd] = useState("17:00");

  const [blockStart, setBlockStart] = useState("");
  const [blockEnd, setBlockEnd] = useState("");
  const [blockReason, setBlockReason] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [dataLoading, setDataLoading] = useState(true);

  const now = useNow();
  const providerTimeZone = useMemo(
    () => safeTimeZone(myProfile?.timeZoneId),
    [myProfile?.timeZoneId]
  );

  const userId = user?.id;
  const canManage = user?.role === "Provider" || user?.role === "Admin";

  const loadPortalData = useCallback((): Promise<void> => {
    if (!userId || !canManage) return Promise.resolve();
    return fetchPortal()
      .then((data) => {
        setAppointments(data.appointments);
        setCategories(data.categories);
        setNotifications(data.notifications);
        setMyProfile(data.profile);
        setMyServices(data.services);
        setSchedule(data.schedule);
        setSvcCategoryId((current) =>
          data.categories.some((c) => c.id === current)
            ? current
            : (data.categories[0]?.id ?? current)
        );
        if (data.profile) {
          setDisplayName(data.profile.displayName);
          setDescription(data.profile.description ?? "");
          setAddress(data.profile.address ?? "");
          setPhoneNumber(data.profile.phoneNumber ?? "");
          setTimeZoneId(data.profile.timeZoneId);
          setBufferMinutes(data.profile.bufferMinutes);
          setNoticeHours(data.profile.cancellationNoticeHours);
        }
      })
      .catch((err) => {
        setError(
          err instanceof ApiError ? err.message : "Failed to load provider portal."
        );
      })
      .finally(() => setDataLoading(false));
  }, [userId, canManage]);

  useEffect(() => {
    void loadPortalData();
  }, [loadPortalData]);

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
        bufferMinutes,
        cancellationNoticeHours: noticeHours,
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

  const startEditService = (s: ServiceDto) => {
    setEditingServiceId(s.id);
    setEditSvcCategoryId(s.serviceCategoryId);
    setEditSvcName(s.name);
    setEditSvcDuration(s.durationMinutes);
    setEditSvcPrice(s.price != null ? String(s.price) : "");
    setEditSvcDescription(s.description ?? "");
    setError(null);
    setFeedback(null);
  };

  const cancelEditService = () => {
    setEditingServiceId(null);
    setEditSvcName("");
    setEditSvcPrice("");
  };

  const setServiceImage = (id: number, imageUrl: string | null) =>
    setMyServices((current) => current.map((s) => (s.id === id ? { ...s, imageUrl } : s)));

  /** A new service has no id yet, so its image waits here until it is published. */
  const chooseNewServiceImage = (image: Blob | null) => {
    if (newServiceImage) URL.revokeObjectURL(newServiceImage.preview);
    setNewServiceImage(image && { image, preview: URL.createObjectURL(image) });
  };

  const handleSubmitService = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      if (editingServiceId != null) {
        await apiFetch<ServiceDto>(`/api/v1/services/${editingServiceId}`, {
          method: "PUT",
          auth: true,
          body: JSON.stringify({
            serviceCategoryId: editSvcCategoryId,
            name: editSvcName,
            durationMinutes: editSvcDuration,
            description: editSvcDescription.trim() || null,
            price: editSvcPrice ? Number(editSvcPrice) : null,
            isActive: myServices.find((s) => s.id === editingServiceId)?.isActive ?? true,
          }),
        });
        setEditingServiceId(null);
        setFeedback("Service updated.");
      } else {
        const created = await apiFetch<ServiceDto>("/api/v1/services", {
          method: "POST",
          auth: true,
          body: JSON.stringify({
            serviceCategoryId: svcCategoryId,
            name: svcName,
            durationMinutes: svcDuration,
            description: svcDescription.trim() || null,
            price: svcPrice ? Number(svcPrice) : null,
          }),
        });
        setSvcName("");
        setSvcPrice("");
        setSvcDescription("");
        setFeedback("Service published.");
        if (newServiceImage) {
          chooseNewServiceImage(null);
          try {
            await uploadImage(serviceImagePath(created.id), newServiceImage.image);
          } catch (err) {
            // The service itself is saved, so say what is missing instead of failing.
            setError(
              `The service was published without its image. ${err instanceof ApiError ? err.message : "The upload failed."} You can add it with Edit.`
            );
          }
        }
      }
      await loadPortalData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to save service.");
    }
  };

  const handleDeleteService = async (id: number) => {
    if (!window.confirm("Delete this service? This cannot be undone.")) return;
    setError(null);
    setFeedback(null);
    try {
      await apiFetch<void>(`/api/v1/services/${id}`, {
        method: "DELETE",
        auth: true,
      });
      if (editingServiceId === id) cancelEditService();
      setFeedback("Service deleted.");
      await loadPortalData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to delete service.");
    }
  };

  const startEditAvailability = (w: WeeklyAvailabilityDto) => {
    setEditingAvailId(w.id);
    setEditingAvail(w);
    setEditAvailDay(w.dayOfWeek);
    setEditAvailStart(timeInputValue(w.startLocalTime));
    setEditAvailEnd(timeInputValue(w.endLocalTime));
    setError(null);
    setFeedback(null);
  };

  const cancelEditAvailability = () => {
    setEditingAvailId(null);
    setEditingAvail(null);
  };

  const handleSubmitAvailability = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      if (editingAvailId != null && editingAvail) {
        const payload: Record<string, unknown> = {
          dayOfWeek: editAvailDay,
          startLocalTime: withSeconds(editAvailStart),
          endLocalTime: withSeconds(editAvailEnd),
        };
        if (editingAvail.effectiveFrom) payload.effectiveFrom = editingAvail.effectiveFrom;
        if (editingAvail.effectiveTo) payload.effectiveTo = editingAvail.effectiveTo;
        await apiFetch<WeeklyAvailabilityDto>(`/api/v1/availability/${editingAvailId}`, {
          method: "PUT",
          auth: true,
          body: JSON.stringify(payload),
        });
        cancelEditAvailability();
        setFeedback("Availability updated.");
      } else {
        await apiFetch<WeeklyAvailabilityDto>("/api/v1/availability", {
          method: "POST",
          auth: true,
          body: JSON.stringify({
            dayOfWeek: availDay,
            startLocalTime: withSeconds(availStart),
            endLocalTime: withSeconds(availEnd),
          }),
        });
        setFeedback(`Added weekly hours for ${DAYS[availDay]}.`);
      }
      await loadPortalData();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to save availability."
      );
    }
  };

  const handleDeleteAvailability = async (id: number) => {
    if (!window.confirm("Delete this availability window?")) return;
    setError(null);
    setFeedback(null);
    try {
      await apiFetch<void>(`/api/v1/availability/${id}`, {
        method: "DELETE",
        auth: true,
      });
      if (editingAvailId === id) cancelEditAvailability();
      setFeedback("Availability window removed.");
      await loadPortalData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to delete availability.");
    }
  };

  const handleDeleteBlockedTime = async (id: number) => {
    if (!window.confirm("Delete this blocked period?")) return;
    setError(null);
    setFeedback(null);
    try {
      await apiFetch<void>(`/api/v1/blocked-times/${id}`, {
        method: "DELETE",
        auth: true,
      });
      setFeedback("Blocked period deleted.");
      await loadPortalData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to delete blocked period.");
    }
  };

  const handleAddBlockedTime = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      // The provider types times on their own clock, whatever zone this browser is in.
      const toUtc = (value: string) =>
        providerTimeZone ? zonedToUtcIso(value, providerTimeZone) : new Date(value).toISOString();
      await apiFetch("/api/v1/blocked-times", {
        method: "POST",
        auth: true,
        body: JSON.stringify({
          startAtUtc: toUtc(blockStart),
          endAtUtc: toUtc(blockEnd),
          reason: blockReason || null,
        }),
      });
      setBlockStart("");
      setBlockEnd("");
      setBlockReason("");
      setFeedback("Blocked period added.");
      await loadPortalData();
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
    const confirmation: Partial<
      Record<typeof action, string>
    > = {
      reject: "Reject this appointment?",
      "no-show": "Mark this appointment as a no-show?",
      cancel: "Cancel this appointment?",
    };
    if (confirmation[action] && !window.confirm(confirmation[action])) {
      return;
    }
    setError(null);
    setFeedback(null);
    try {
      await apiFetch<AppointmentDto>(`/api/v1/appointments/${id}/${action}`, {
        method: "POST",
        auth: true,
        body: JSON.stringify({ reason: null }),
      });
      setFeedback(ACTION_FEEDBACK[action]);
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

  // Work out "today" in the provider's own zone, then move by whole days.
  const targetDateKey = useMemo(() => {
    const todayKey = dateKeyInZone(new Date(), providerTimeZone);
    const [year, month, day] = todayKey.split("-").map(Number);
    if (!year || !month || !day) return "";
    const date = new Date(Date.UTC(year, month - 1, day + selectedDayOffset));
    return date.toISOString().slice(0, 10);
  }, [selectedDayOffset, providerTimeZone]);

  const targetDateLabel = useMemo(() => {
    const [year, month, day] = targetDateKey.split("-").map(Number);
    if (!year || !month || !day) return "Selected day";
    return new Date(year, month - 1, day).toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  }, [targetDateKey]);

  // The schedule grid/list must reflect the selected day, not every appointment.
  const dayAppointments = useMemo(
    () =>
      filteredAppointments.filter(
        (appointment) =>
          ON_CALENDAR.has(appointment.status) &&
          dateKeyInZone(new Date(appointment.startAtUtc), providerTimeZone) ===
            targetDateKey
      ),
    [filteredAppointments, providerTimeZone, targetDateKey]
  );

  const gridHours = useMemo(() => {
    const booked = dayAppointments.map((a) =>
      hourInZone(new Date(a.startAtUtc), providerTimeZone)
    );
    const first = Math.min(GRID_START, ...booked);
    const last = Math.max(GRID_END, ...booked);
    return Array.from({ length: last - first + 1 }, (_, i) => first + i);
  }, [dayAppointments, providerTimeZone]);

  const upcoming = useMemo(
    () =>
      appointments
        .filter(
          (a) =>
            (a.status === "Pending" || a.status === "Confirmed") &&
            new Date(a.endAtUtc).getTime() > now
        )
        .sort((a, b) => a.startAtUtc.localeCompare(b.startAtUtc)),
    [appointments, now]
  );

  const sumPrices = (status: string) =>
    appointments
      .filter((a) => a.status === status)
      .reduce((sum, a) => sum + (a.priceSnapshot ?? 0), 0);

  /** Outcomes can only be recorded once the appointment has begun. */
  const hasStarted = (a: AppointmentDto) => new Date(a.startAtUtc).getTime() <= now;

  // Real series for the sparklines and the activity trend.
  const appointmentTrend = useMemo(
    () => buildDailyTrend(appointments.map((a) => a.startAtUtc)),
    [appointments]
  );
  const confirmedTrend = useMemo(
    () =>
      buildDailyTrend(
        appointments
          .filter((a) => a.status === "Confirmed")
          .map((a) => a.startAtUtc)
      ),
    [appointments]
  );
  const pendingTrend = useMemo(
    () =>
      buildDailyTrend(
        appointments
          .filter((a) => a.status === "Pending")
          .map((a) => a.startAtUtc)
      ),
    [appointments]
  );
  const serviceTrend = useMemo(
    () => buildDailyTrend(myServices.map((s) => s.createdAtUtc)),
    [myServices]
  );

  const blockedTimes = schedule?.blockedTimes ?? [];

  const portalLoading = authLoading || dataLoading;

  if (!authLoading && (!user || (user.role !== "Provider" && user.role !== "Admin"))) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-line bg-surface p-10 text-center">
        <h1 className="text-xl font-semibold text-heading">
          Provider access required
        </h1>
        <p className="mt-2 text-sm text-body">
          Sign in with a Provider or Admin account to manage schedules and
          incoming appointments.
        </p>
        <Link
          href={loginHref("/provider")}
          className="mt-5 inline-block rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white"
        >
          Sign In
        </Link>
      </div>
    );
  }

  const tabs: SidebarTab[] = [
    { id: "overview", label: "Overview", icon: "grid", badge: pendingCount },
    { id: "appointments", label: "Appointments", icon: "calendar", badge: appointments.length },
    { id: "services", label: "Services", icon: "briefcase", badge: myServices.length },
    { id: "schedule", label: "Hours & Blocks", icon: "clock" },
    { id: "profile", label: "Profile", icon: "user" },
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
                  label: "Total Bookings",
                  value: appointments.length,
                  icon: "calendar" as IconName,
                  points: appointmentTrend.map((point) => point.value),
                },
                {
                  label: "Confirmed",
                  value: confirmedCount,
                  icon: "check" as IconName,
                  points: confirmedTrend.map((point) => point.value),
                },
                {
                  label: "Pending",
                  value: pendingCount,
                  icon: "clock" as IconName,
                  points: pendingTrend.map((point) => point.value),
                },
                {
                  label: "Active Services",
                  value: myServices.length,
                  icon: "briefcase" as IconName,
                  points: serviceTrend.map((point) => point.value),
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

          {/* Main Asymmetric Grid */}
          <div className="grid gap-5 xl:grid-cols-12">
            {/* Left 8 Columns: Schedule Grid + Appointments Table */}
            <div className="space-y-5 xl:col-span-8">
              <div className="rounded-2xl border border-line bg-surface p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedDayOffset((d) => d - 1)}
                      aria-label="Previous day"
                      className="rounded-full border border-line px-2.5 py-1 text-xs text-body transition hover:bg-sunken hover:shadow-sm"
                    >
                      ‹
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedDayOffset((d) => d + 1)}
                      aria-label="Next day"
                      className="rounded-full border border-line px-2.5 py-1 text-xs text-body transition hover:bg-sunken hover:shadow-sm"
                    >
                      ›
                    </button>
                    <span className="ml-1 rounded-full bg-subtle px-3 py-1 text-xs font-semibold text-heading">
                      {targetDateLabel}
                    </span>
                  </div>

                  <div className="inline-flex rounded-xl bg-sunken p-1 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setCalendarView("grid")}
                      aria-pressed={calendarView === "grid"}
                      className={`rounded-lg px-3 py-1 transition ${
                        calendarView === "grid"
                          ? "bg-brand text-white"
                          : "text-body"
                      }`}
                    >
                      Schedule
                    </button>
                    <button
                      type="button"
                      onClick={() => setCalendarView("list")}
                      aria-pressed={calendarView === "list"}
                      className={`rounded-lg px-3 py-1 transition ${
                        calendarView === "list"
                          ? "bg-brand text-white"
                          : "text-body"
                      }`}
                    >
                      List
                    </button>
                  </div>
                </div>

                {calendarView === "grid" ? (
                  <div className="mt-4 divide-y divide-line">
                    {dayAppointments.length === 0 && (
                      <p className="pb-3 text-xs text-accent">
                        No appointments on {targetDateLabel}.
                      </p>
                    )}
                    {gridHours.map((hour) => {
                      const label =
                        `${hour % 12 || 12} ${hour < 12 ? "AM" : "PM"}`;
                      const hourAppts = dayAppointments.filter(
                        (a) =>
                          hourInZone(new Date(a.startAtUtc), providerTimeZone) ===
                          hour
                      );

                      return (
                        <div
                          key={hour}
                          className="flex min-h-[44px] items-center gap-4 py-1.5"
                        >
                          <span className="w-12 shrink-0 text-[11px] font-medium text-faint">
                            {label}
                          </span>
                          <div className="flex flex-1 flex-wrap gap-2">
                            {hourAppts.map((a) => (
                              <div
                                key={a.id}
                                className="flex items-center gap-2 rounded-xl border border-mint/60 bg-tint/70 px-3 py-1.5 text-xs"
                              >
                                <span className="h-2 w-2 rounded-full bg-primary" />
                                <span className="font-semibold text-ink">
                                  {a.serviceNameSnapshot}
                                </span>
                                <span className="text-body">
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
                    {dayAppointments.slice(0, 6).map((a) => (
                      <div
                        key={a.id}
                        className="flex items-center justify-between rounded-xl bg-canvas px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-ink">
                            {a.serviceNameSnapshot} · {a.customerName}
                          </p>
                          <p className="text-accent">
                            {formatDateTime(a.startAtUtc, providerTimeZone ?? undefined)}
                          </p>
                        </div>
                        <StatusBadge status={a.status} />
                      </div>
                    ))}
                    {dayAppointments.length === 0 && (
                      <p className="text-xs text-accent">
                        No appointments on {targetDateLabel}.
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Appointments Action Table */}
              <div className="rounded-2xl border border-line bg-surface p-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-heading">
                    Appointments
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab("appointments")}
                    className="text-xs font-semibold text-accent hover:text-heading"
                  >
                    View all →
                  </button>
                </div>

                {filteredAppointments.length === 0 ? (
                  <p className="mt-4 text-xs text-accent">
                    No appointments yet.
                  </p>
                ) : (
                  <div className="mt-3 space-y-2">
                    {[...filteredAppointments]
                      // Requests awaiting an answer lead; the rest stay newest first.
                      .sort((a, b) => Number(b.status === "Pending") - Number(a.status === "Pending"))
                      .slice(0, 5)
                      .map((apt, index) => (
                      <div
                        key={apt.id}
                        style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }}
                        className="animate-fade-up flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <span className="font-bold text-accent">
                            {apt.publicReference}
                          </span>{" "}
                          <span className="font-semibold text-ink">
                            {apt.serviceNameSnapshot}
                          </span>{" "}
                          <span className="text-body">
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
                                className="rounded-full bg-primary px-2.5 py-1 text-[11px] font-semibold text-white"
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
                          {apt.status === "Confirmed" && hasStarted(apt) && (
                            <button
                              type="button"
                              onClick={() =>
                                handleAppointmentAction(apt.id, "complete")
                              }
                              className="rounded-full bg-brand px-2.5 py-1 text-[11px] font-semibold text-white"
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
              <div className="rounded-2xl border border-line bg-surface p-5">
                <h3 className="text-sm font-semibold text-heading">
                  Upcoming
                </h3>
                <div className="mt-3 space-y-2.5">
                  {upcoming
                    .slice(0, 4)
                    .map((a) => (
                      <div
                        key={a.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-canvas px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-ink">
                            {a.customerName}
                          </p>
                          <p className="text-[11px] text-accent">
                            {formatDateTime(a.startAtUtc, providerTimeZone ?? undefined)}
                          </p>
                        </div>
                        <StatusBadge status={a.status} />
                      </div>
                    ))}
                  {upcoming.length === 0 && (
                    <p className="text-xs text-accent">
                      No upcoming bookings.
                    </p>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-heading">
                    Messages
                  </h3>
                  <Link
                    href="/notifications"
                    className="text-[11px] font-semibold text-accent"
                  >
                    All
                  </Link>
                </div>
                <div className="mt-3 space-y-2.5">
                  {notifications.slice(0, 3).map((n) => (
                    <div
                      key={n.id}
                      className="rounded-xl bg-canvas px-3 py-2 text-xs"
                    >
                      <p className="font-semibold text-ink">{n.title}</p>
                      <p className="line-clamp-1 text-[11px] text-body">
                        {n.message}
                      </p>
                    </div>
                  ))}
                  {notifications.length === 0 && (
                    <p className="text-xs text-accent">No alerts yet.</p>
                  )}
                </div>
              </div>

              <div className="space-y-4 rounded-2xl border border-line bg-surface p-5">
                <h3 className="text-sm font-semibold text-heading">
                  Status Breakdown
                </h3>
                <StatusDonutChart
                  data={[
                    {
                      label: "Confirmed",
                      value: confirmedCount,
                      color: "var(--color-brand)",
                    },
                    { label: "Pending", value: pendingCount, color: "var(--color-mint)" },
                    {
                      label: "Completed",
                      value: completedCount,
                      color: "var(--color-heading)",
                    },
                  ]}
                />
                <ActivityTrendChart data={appointmentTrend} />
                <dl className="grid grid-cols-2 gap-3 border-t border-line pt-4 text-xs">
                  <div>
                    <dt className="text-accent">Earned</dt>
                    <dd className="mt-0.5 text-lg font-bold text-heading">
                      {formatPrice(sumPrices("Completed")).replace("Free", "$0")}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-accent">Confirmed value</dt>
                    <dd className="mt-0.5 text-lg font-bold text-heading">
                      {formatPrice(sumPrices("Confirmed")).replace("Free", "$0")}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === "appointments" && (
        <div className="space-y-3 rounded-2xl border border-line bg-surface p-6">
          <h2 className="text-lg font-semibold text-heading">
            All Provider Appointments
          </h2>
          {filteredAppointments.length === 0 && !portalLoading && (
            <p className="text-sm text-accent">
              {search.trim() ? "No appointments match your search." : "No appointments yet."}
            </p>
          )}
          {filteredAppointments.map((apt, index) => (
            <div
              key={apt.id}
              style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }}
              className="animate-fade-up flex flex-col justify-between gap-3 rounded-2xl border border-line bg-canvas p-4 transition-all duration-300 hover:shadow-lg md:flex-row md:items-center"
            >
              <div className="flex items-start gap-3.5">
              <Avatar name={apt.customerName} url={apt.customerPhotoUrl} size={44} />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-accent">
                    {apt.publicReference}
                  </span>
                  <StatusBadge status={apt.status} />
                </div>
                <p className="mt-1 font-semibold text-ink">
                  {apt.serviceNameSnapshot} · {apt.customerName}
                </p>
                <p className="text-xs text-body">
                  {formatDateTime(apt.startAtUtc, providerTimeZone ?? undefined)} (
                  {apt.durationMinutesSnapshot} min)
                </p>
                {apt.customerNote && (
                  <p className="mt-1.5 max-w-xl rounded-xl bg-subtle px-3 py-2 text-xs text-body">
                    <span className="font-semibold text-heading">Note: </span>
                    {apt.customerNote}
                  </p>
                )}
              </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {apt.status === "Pending" && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleAppointmentAction(apt.id, "confirm")}
                      className="rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-white"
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
                    {hasStarted(apt) && (
                      <>
                    <button
                      type="button"
                      onClick={() => handleAppointmentAction(apt.id, "complete")}
                      className="rounded-full bg-brand px-3.5 py-1.5 text-xs font-semibold text-white"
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
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => handleAppointmentAction(apt.id, "cancel")}
                      className="rounded-full border border-slate-300 bg-surface px-3.5 py-1.5 text-xs font-semibold text-slate-700"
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
          onSubmit={handleSubmitService}
          className="space-y-4 rounded-2xl border border-line bg-surface p-6"
        >
          <h2 className="text-lg font-semibold text-heading">
            Manage Services
          </h2>
          <select
            aria-label="Service category"
            value={editingServiceId != null ? editSvcCategoryId : svcCategoryId}
            onChange={(e) => {
              if (editingServiceId == null) setSvcCategoryId(Number(e.target.value));
              else setEditSvcCategoryId(Number(e.target.value));
            }}
            className="w-full rounded-2xl border border-line-strong bg-canvas px-4 py-2.5 text-sm"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            required
            aria-label="Service name"
            value={editingServiceId != null ? editSvcName : svcName}
            onChange={(e) => {
              if (editingServiceId == null) setSvcName(e.target.value);
              else setEditSvcName(e.target.value);
            }}
            placeholder="Service Name (e.g. Initial Consultation)"
            className="w-full rounded-2xl border border-line-strong bg-canvas px-4 py-2.5 text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              min={5}
              max={480}
              required
              aria-label="Duration in minutes"
              value={editingServiceId != null ? editSvcDuration : svcDuration}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (editingServiceId == null) setSvcDuration(v);
                else setEditSvcDuration(v);
              }}
              className="rounded-2xl border border-line-strong bg-canvas px-4 py-2.5 text-sm"
            />
            <input
              type="number"
              min={0}
              step="0.01"
              aria-label="Price (optional)"
              value={editingServiceId != null ? editSvcPrice : svcPrice}
              onChange={(e) => {
                if (editingServiceId == null) setSvcPrice(e.target.value);
                else setEditSvcPrice(e.target.value);
              }}
              placeholder="Price (optional)"
              className="rounded-2xl border border-line-strong bg-canvas px-4 py-2.5 text-sm"
            />
          </div>
          <textarea
            rows={2}
            maxLength={2000}
            aria-label="Service description (optional)"
            value={editingServiceId != null ? editSvcDescription : svcDescription}
            onChange={(e) => {
              if (editingServiceId == null) setSvcDescription(e.target.value);
              else setEditSvcDescription(e.target.value);
            }}
            placeholder="What should customers expect? (optional)"
            className="w-full rounded-2xl border border-line-strong bg-canvas px-4 py-2.5 text-sm"
          />
          {editingServiceId != null ? (
            <ImagePicker
              key={editingServiceId}
              label="Service image (optional)"
              hint="Customers see it when choosing a service. Saved as soon as you choose it."
              shape="wide"
              url={myServices.find((s) => s.id === editingServiceId)?.imageUrl}
              onPick={async (image) =>
                setServiceImage(editingServiceId, await uploadImage(serviceImagePath(editingServiceId), image))
              }
              onRemove={async () => {
                await removeImage(serviceImagePath(editingServiceId));
                setServiceImage(editingServiceId, null);
              }}
            />
          ) : (
            <ImagePicker
              label="Service image (optional)"
              hint="Customers see it when choosing a service."
              shape="wide"
              url={newServiceImage?.preview}
              onPick={(image) => chooseNewServiceImage(image)}
              onRemove={() => chooseNewServiceImage(null)}
            />
          )}
          <div className="flex gap-2">
            <button
              type="submit"
              className="rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white"
            >
              {editingServiceId != null ? "Update Service" : "Publish Service"}
            </button>
            {editingServiceId != null && (
              <button
                type="button"
                onClick={cancelEditService}
                className="rounded-full border border-line-strong px-6 py-2.5 text-sm font-semibold text-body transition hover:bg-subtle"
              >
                Cancel
              </button>
            )}
          </div>

          {myServices.length > 0 && (
            <div className="space-y-2 pt-3">
              {myServices.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-canvas px-4 py-2.5 text-sm"
                >
                  <div className="flex items-center gap-3">
                    <Avatar name={s.name} url={s.imageUrl} size={40} className="rounded-xl" />
                    <span>
                      <span className="font-semibold">{s.name}</span>
                      <span className="ml-2 text-accent">
                        {s.durationMinutes} min ·{" "}
                        {formatPrice(s.price)}
                      </span>
                    </span>
                  </div>
                  <span className="flex shrink-0 gap-2">
                    <button
                      type="button"
                      onClick={() => startEditService(s)}
                      aria-label={`Edit service ${s.name}`}
                      className="rounded-lg border border-line-strong px-2.5 py-1 text-xs font-semibold text-body transition hover:bg-subtle"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteService(s.id)}
                      aria-label={`Delete service ${s.name}`}
                      className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 transition hover:bg-red-50"
                    >
                      Delete
                    </button>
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
            onSubmit={handleSubmitAvailability}
            className="space-y-4 rounded-2xl border border-line bg-surface p-6"
          >
            <h2 className="text-lg font-semibold text-heading">
              {editingAvailId != null ? "Update Weekly Availability" : "Add Weekly Availability"}
            </h2>
            <select
              aria-label="Day of week"
              value={editingAvailId != null ? editAvailDay : availDay}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (editingAvailId == null) setAvailDay(v);
                else setEditAvailDay(v);
              }}
              className="w-full rounded-2xl border border-line-strong bg-canvas px-4 py-2.5 text-sm"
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
                type="time"
                aria-label="Start time"
                value={editingAvailId != null ? editAvailStart : availStart}
                onChange={(e) => {
                  if (editingAvailId == null) setAvailStart(e.target.value);
                  else setEditAvailStart(e.target.value);
                }}
                className="rounded-2xl border border-line-strong bg-canvas px-4 py-2.5 text-sm"
              />
              <input
                required
                type="time"
                aria-label="End time"
                value={editingAvailId != null ? editAvailEnd : availEnd}
                onChange={(e) => {
                  if (editingAvailId == null) setAvailEnd(e.target.value);
                  else setEditAvailEnd(e.target.value);
                }}
                className="rounded-2xl border border-line-strong bg-canvas px-4 py-2.5 text-sm"
              />
            </div>
            <button
              type="submit"
              className="rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white"
            >
              {editingAvailId != null ? "Update Hours" : "Add Working Hours"}
            </button>
            {editingAvailId != null && (
              <button
                type="button"
                onClick={cancelEditAvailability}
                className="ml-2 rounded-full border border-line-strong px-6 py-2.5 text-sm font-semibold text-body transition hover:bg-subtle"
              >
                Cancel
              </button>
            )}
          </form>

          <form
            onSubmit={handleAddBlockedTime}
            className="space-y-4 rounded-2xl border border-line bg-surface p-6"
          >
            <h2 className="text-lg font-semibold text-heading">
              Block Time Off
            </h2>
            <p className="text-xs text-accent">
              Times are in your profile&apos;s zone ({(providerTimeZone ?? "browser time").replace(/_/g, " ")}).
            </p>
            <input
              type="datetime-local"
              required
              aria-label="Blocked start time"
              value={blockStart}
              onChange={(e) => setBlockStart(e.target.value)}
              className="w-full rounded-2xl border border-line-strong bg-canvas px-4 py-2.5 text-sm"
            />
            <input
              type="datetime-local"
              required
              aria-label="Blocked end time"
              value={blockEnd}
              onChange={(e) => setBlockEnd(e.target.value)}
              className="w-full rounded-2xl border border-line-strong bg-canvas px-4 py-2.5 text-sm"
            />
            <input
              aria-label="Block reason (optional)"
              value={blockReason}
              onChange={(e) => setBlockReason(e.target.value)}
              placeholder="Reason (optional)"
              className="w-full rounded-2xl border border-line-strong bg-canvas px-4 py-2.5 text-sm"
            />
            <button
              type="submit"
              className="rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white"
            >
              Block Period
            </button>
          </form>

          {schedule && schedule.weeklyAvailability.length > 0 && (
            <div className="space-y-2 rounded-2xl border border-line bg-surface p-5">
              <h3 className="text-sm font-semibold text-heading">
                Weekly Availability ({schedule.weeklyAvailability.length})
              </h3>
              {schedule.weeklyAvailability.map((w) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-canvas px-4 py-2.5 text-sm"
                >
                  <span className="font-semibold">
                    {DAYS[w.dayOfWeek] ?? `Day ${w.dayOfWeek + 1}`}{" "}
                    {timeInputValue(w.startLocalTime)} – {timeInputValue(w.endLocalTime)}
                  </span>
                  <span className="flex shrink-0 gap-2">
                    <button
                      type="button"
                      onClick={() => startEditAvailability(w)}
                      aria-label={`Edit availability for ${w.id}`}
                      className="rounded-lg border border-line-strong px-2.5 py-1 text-xs font-semibold text-body transition hover:bg-subtle"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteAvailability(w.id)}
                      aria-label={`Delete availability for ${w.id}`}
                      className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 transition hover:bg-red-50"
                    >
                      Delete
                    </button>
                  </span>
                </div>
              ))}
            </div>
          )}

          {blockedTimes.length > 0 && (
            <div className="space-y-2 rounded-2xl border border-line bg-surface p-5">
              <h3 className="text-sm font-semibold text-heading">
                Blocked Times ({blockedTimes.length})
              </h3>
              {blockedTimes.map((bt) => (
                <div
                  key={bt.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-canvas px-4 py-2.5 text-sm"
                >
                  <span className="font-semibold">
                    {formatDateTime(bt.startAtUtc, providerTimeZone ?? undefined)} –{" "}
                    {formatDateTime(bt.endAtUtc, providerTimeZone ?? undefined)}
                    {bt.reason ? ` · ${bt.reason}` : ""}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleDeleteBlockedTime(bt.id)}
                    aria-label={`Delete blocked period ${bt.id}`}
                    className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 transition hover:bg-red-50"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === "profile" && (
        <form
          onSubmit={handleSaveProfile}
          className="max-w-xl space-y-4 rounded-2xl border border-line bg-surface p-6"
        >
          <h2 className="text-lg font-semibold text-heading">
            {myProfile ? "Update Provider Profile" : "Create Provider Profile"}
          </h2>
          {myProfile ? (
            <ImagePicker
              label="Provider photo or logo"
              hint="Customers see it in search and on your page. Saved as soon as you choose it."
              url={myProfile.photoUrl}
              onPick={async (image) => {
                const photoUrl = await uploadImage(PROVIDER_PHOTO_PATH, image);
                setMyProfile((current) => current && { ...current, photoUrl });
              }}
              onRemove={async () => {
                await removeImage(PROVIDER_PHOTO_PATH);
                setMyProfile((current) => current && { ...current, photoUrl: null });
              }}
            />
          ) : (
            <p className="text-sm text-body">You can add a photo or logo once the profile is created.</p>
          )}
          <input
            required
            aria-label="Business or display name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Business / Display Name"
            className="w-full rounded-2xl border border-line-strong bg-canvas px-4 py-2.5 text-sm"
          />
          <input
            required
            aria-label="Time zone ID"
            list="time-zones"
            value={timeZoneId}
            onChange={(e) => setTimeZoneId(e.target.value)}
            placeholder="TimeZoneId (e.g. UTC, Africa/Addis_Ababa)"
            className="w-full rounded-2xl border border-line-strong bg-canvas px-4 py-2.5 text-sm"
          />
          <datalist id="time-zones">
            {Intl.supportedValuesOf("timeZone").map((zone) => (
              <option key={zone} value={zone} />
            ))}
          </datalist>
          <input
            aria-label="Address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Address"
            className="w-full rounded-2xl border border-line-strong bg-canvas px-4 py-2.5 text-sm"
          />
          <input
            aria-label="Phone number"
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            placeholder="Phone Number"
            className="w-full rounded-2xl border border-line-strong bg-canvas px-4 py-2.5 text-sm"
          />
          <textarea
            aria-label="Description"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description"
            className="w-full rounded-2xl border border-line-strong bg-canvas px-4 py-2.5 text-sm"
          />
          <fieldset className="grid gap-4 rounded-2xl border border-line p-4 sm:grid-cols-2">
            <legend className="px-1 text-xs font-semibold text-accent">Booking rules</legend>
            <label className="block text-sm font-semibold text-heading">
              Time between appointments
              <select
                value={bufferMinutes}
                onChange={(e) => setBufferMinutes(Number(e.target.value))}
                className="mt-1.5 w-full rounded-2xl border border-line-strong bg-canvas px-4 py-2.5 text-sm font-normal"
              >
                {withCurrent([0, 5, 10, 15, 20, 30, 45, 60, 90, 120], bufferMinutes).map((minutes) => (
                  <option key={minutes} value={minutes}>
                    {minutes === 0 ? "None" : `${minutes} minutes`}
                  </option>
                ))}
              </select>
              <span className="mt-1.5 block text-xs font-normal text-body">
                Kept free before and after each appointment.
              </span>
            </label>
            <label className="block text-sm font-semibold text-heading">
              Cancellation notice
              <select
                value={noticeHours}
                onChange={(e) => setNoticeHours(Number(e.target.value))}
                className="mt-1.5 w-full rounded-2xl border border-line-strong bg-canvas px-4 py-2.5 text-sm font-normal"
              >
                {withCurrent([0, 1, 2, 4, 12, 24, 48, 72, 168], noticeHours).map((hours) => (
                  <option key={hours} value={hours}>
                    {hours === 0 ? "None" : formatNotice(hours)}
                  </option>
                ))}
              </select>
              <span className="mt-1.5 block text-xs font-normal text-body">
                After this, customers can&apos;t cancel or move a confirmed visit. Applies to new bookings.
              </span>
            </label>
          </fieldset>
          <button
            type="submit"
            className="rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white"
          >
            {myProfile ? "Save Profile" : "Create Profile"}
          </button>
        </form>
      )}
    </DashboardShell>
  );
}
