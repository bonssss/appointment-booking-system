"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { AddToCalendar } from "@/components/AddToCalendar";
import { AppointmentTimeline } from "@/components/AppointmentTimeline";
import { DateStrip } from "@/components/DateStrip";
import { UpNextCard } from "@/components/UpNextCard";
import { humanizeStatus, StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/context/AuthContext";
import { apiFetch, ApiError, fetchAllPages } from "@/lib/api";
import { formatDateTime, formatPrice, formatSlotTime } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { loginHref } from "@/lib/navigation";
import { customerCanChange } from "@/lib/policy";
import type {
  AppointmentDto,
  AvailabilitySummaryResponse,
  AvailableSlotDto,
  AvailableSlotsResponse,
  PagedResponse,
} from "@/types/api";
import { APPOINTMENT_STATUSES } from "@/types/api";

const PAGE_SIZE = 10;
/** Pending and confirmed visits still to come; everything else maps to an API filter. */
const UPCOMING = "Upcoming";
const STATUS_TABS = [UPCOMING, "", ...APPOINTMENT_STATUSES];

export default function MyAppointmentsPage() {
  const { user, isLoading: authLoading } = useAuth();
  const [result, setResult] = useState<{
    key: string;
    items: AppointmentDto[];
    totalPages: number;
  } | null>(null);
  const [active, setActive] = useState<AppointmentDto[]>([]);
  const [page, setPage] = useState(1);
  const latestKey = useRef("");
  const [openTimeline, setOpenTimeline] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState(UPCOMING);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Reschedule state
  const [rescheduleTarget, setRescheduleTarget] =
    useState<AppointmentDto | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [summary, setSummary] = useState<AvailabilitySummaryResponse | null>(null);
  const [slotResult, setSlotResult] = useState<{
    key: string;
    slots: AvailableSlotDto[];
    error: string | null;
  } | null>(null);
  const [selectedNewSlot, setSelectedNewSlot] =
    useState<AvailableSlotDto | null>(null);
  const [rescheduleReason, setRescheduleReason] = useState("");

  // Review state
  const [reviewTarget, setReviewTarget] = useState<AppointmentDto | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");

  const userId = user?.id;
  const showUpcoming = statusFilter === UPCOMING;
  const apiStatus = showUpcoming ? "" : statusFilter;
  const now = useNow();
  const listKey = `page=${page}&pageSize=${PAGE_SIZE}${apiStatus ? `&status=${apiStatus}` : ""}`;

  const loadAppointments = useCallback((): Promise<void> => {
    if (!userId) return Promise.resolve();
    return Promise.all([
      apiFetch<PagedResponse<AppointmentDto>>(
        `/api/v1/appointments/mine?${listKey}`,
        { auth: true }
      ),
      fetchAllPages<AppointmentDto>("/api/v1/appointments/mine?status=Pending", { auth: true }),
      fetchAllPages<AppointmentDto>("/api/v1/appointments/mine?status=Confirmed", { auth: true }),
    ])
      .then(([res, pending, confirmed]) => {
        setActive([...pending, ...confirmed]);
        // Ignore a slow response for a filter or page the user has already left.
        if (latestKey.current === listKey) {
          setResult({ key: listKey, items: res.items, totalPages: Math.max(1, res.totalPages) });
        }
      })
      .catch((err) => {
        setError(
          err instanceof ApiError ? err.message : "Failed to load appointments."
        );
        setResult((prev) => ({ items: prev?.items ?? [], totalPages: prev?.totalPages ?? 1, key: listKey }));
      });
  }, [userId, listKey]);

  useEffect(() => {
    latestKey.current = listKey;
    void loadAppointments();
  }, [listKey, loadAppointments]);

  const loading = authLoading || result === null;
  const refreshing = result !== null && result.key !== listKey;
  const appointments = showUpcoming
    ? active
        .filter((apt) => new Date(apt.endAtUtc).getTime() > now)
        .sort((a, b) => a.startAtUtc.localeCompare(b.startAtUtc))
    : (result?.items ?? []);
  const totalPages = showUpcoming ? 1 : (result?.totalPages ?? 1);

  // Reschedule: per-day openings, then the times on the chosen day.
  useEffect(() => {
    if (!rescheduleTarget) return;
    let current = true;
    apiFetch<AvailabilitySummaryResponse>(
      `/api/v1/providers/${rescheduleTarget.providerProfileId}/availability-summary?serviceId=${rescheduleTarget.serviceId}&days=21`
    )
      .then((res) => current && setSummary(res))
      .catch((err) => {
        if (!current) return;
        setSlotResult({
          key: "",
          slots: [],
          error: err instanceof ApiError ? err.message : "Failed to load available times.",
        });
      });
    return () => {
      current = false;
    };
  }, [rescheduleTarget]);

  const chosenDate =
    rescheduleDate || summary?.nextAvailable?.startLocal.slice(0, 10) || summary?.days[0]?.date || "";
  const slotKey =
    rescheduleTarget && chosenDate
      ? `/api/v1/providers/${rescheduleTarget.providerProfileId}/available-slots?serviceId=${rescheduleTarget.serviceId}&date=${chosenDate}`
      : "";

  useEffect(() => {
    if (!slotKey) return;
    let current = true;
    apiFetch<AvailableSlotsResponse>(slotKey)
      .then((res) => {
        if (current) setSlotResult({ key: slotKey, slots: res.slots, error: null });
      })
      .catch((err) => {
        if (!current) return;
        setSlotResult({
          key: slotKey,
          slots: [],
          error: err instanceof ApiError ? err.message : "Failed to load available times.",
        });
      });
    return () => {
      current = false;
    };
  }, [slotKey]);

  const slotsError = slotResult?.key === slotKey ? slotResult.error : null;
  const loadingSlots = slotResult?.key !== slotKey;
  const rescheduleSlots = loadingSlots ? [] : (slotResult?.slots ?? []);

  const openReschedule = (apt: AppointmentDto | null) => {
    setRescheduleTarget(apt);
    setRescheduleDate("");
    setRescheduleReason("");
    setSelectedNewSlot(null);
    setSummary(null);
    setSlotResult(null);
    setReviewTarget(null);
  };

  const handleCancel = async (id: number) => {
    if (!window.confirm("Cancel this appointment? This cannot be undone.")) {
      return;
    }
    setError(null);
    setFeedback(null);
    try {
      await apiFetch<AppointmentDto>(`/api/v1/appointments/${id}/cancel`, {
        method: "POST",
        auth: true,
        body: JSON.stringify({ reason: "Cancelled by customer" }),
      });
      setFeedback("Appointment cancelled.");
      await loadAppointments();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to cancel appointment."
      );
    }
  };

  const handleReschedule = async () => {
    if (!rescheduleTarget || !selectedNewSlot) return;
    setError(null);
    setFeedback(null);
    try {
      await apiFetch<AppointmentDto>(
        `/api/v1/appointments/${rescheduleTarget.id}/reschedule`,
        {
          method: "POST",
          auth: true,
          body: JSON.stringify({
            newStartAtUtc: selectedNewSlot.startAtUtc,
            reason: rescheduleReason.trim() || null,
          }),
        }
      );
      setFeedback("New time requested. The provider will confirm it shortly.");
      openReschedule(null);
      await loadAppointments();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to reschedule appointment."
      );
    }
  };

  const handleSubmitReview = async () => {
    if (!reviewTarget) return;
    setError(null);
    setFeedback(null);
    try {
      await apiFetch(`/api/v1/appointments/${reviewTarget.id}/review`, {
        method: "POST",
        auth: true,
        body: JSON.stringify({
          rating,
          comment: comment.trim() || null,
        }),
      });
      setFeedback("Thank you! Your review has been published.");
      setReviewTarget(null);
      setComment("");
      setRating(5);
      await loadAppointments();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to submit review."
      );
    }
  };

  if (!authLoading && !user) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-line bg-surface p-10 text-center">
        <h1 className="text-xl font-semibold text-heading">
          Sign in to view your appointments
        </h1>
        <Link
          href={loginHref("/appointments")}
          className="mt-5 inline-block rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white"
        >
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="landing-card-shadow flex flex-col justify-between gap-4 rounded-3xl border border-line bg-surface p-7 sm:flex-row sm:items-center">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-accent">
            Customer Dashboard
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-heading">
            My Appointments
          </h1>
        </div>
        <Link
          href="/providers"
          className="rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover"
        >
          + Book New Appointment
        </Link>
      </div>

      <UpNextCard appointments={active} />

      {/* Status Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab || "All"}
            type="button"
            onClick={() => {
              setStatusFilter(tab);
              setPage(1);
            }}
            aria-pressed={statusFilter === tab}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition hover:shadow-sm ${
              statusFilter === tab
                ? "bg-primary text-white"
                : "bg-surface text-body border border-line hover:bg-tint"
            }`}
          >
            {tab ? humanizeStatus(tab) : "All"}
          </button>
        ))}
      </div>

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

      {/* Reschedule Panel */}
      {rescheduleTarget && (
        <div className="landing-card-shadow space-y-4 rounded-3xl border border-mint bg-surface p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-heading">
              Reschedule {rescheduleTarget.publicReference}
            </h2>
            <button
              type="button"
              onClick={() => openReschedule(null)}
              className="text-xs font-semibold text-accent hover:text-heading"
            >
              Close
            </button>
          </div>
          <div className="flex flex-wrap items-end gap-4">
            <div>
              <label
                htmlFor="reschedule-date"
                className="mb-1 block text-xs font-semibold text-accent"
              >
                New date
              </label>
              <input
                id="reschedule-date"
                type="date"
                value={chosenDate}
                min={summary?.days[0]?.date}
                onChange={(e) => {
                  setRescheduleDate(e.target.value);
                  setSelectedNewSlot(null);
                }}
                className="rounded-2xl border border-line-strong bg-canvas px-4 py-2 text-sm"
              />
            </div>
            <div className="min-w-[200px] flex-1">
              <label
                htmlFor="reschedule-reason"
                className="mb-1 block text-xs font-semibold text-accent"
              >
                Reason (optional)
              </label>
              <input
                id="reschedule-reason"
                type="text"
                value={rescheduleReason}
                onChange={(e) => setRescheduleReason(e.target.value)}
                placeholder="Reason (optional)"
                className="w-full rounded-2xl border border-line-strong bg-canvas px-4 py-2 text-sm"
              />
            </div>
          </div>
          {summary && (
            <DateStrip
              days={summary.days}
              selected={chosenDate}
              onSelect={(date) => {
                setRescheduleDate(date);
                setSelectedNewSlot(null);
              }}
            />
          )}
          {summary && (
            <p className="text-xs text-accent">
              Times are shown in the provider&apos;s time zone ({summary.timeZoneId.replace(/_/g, " ")}).
            </p>
          )}
          {slotsError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
            >
              {slotsError}
            </div>
          )}
          {loadingSlots && !slotsError ? (
            <div
              aria-label="Loading available times"
              className="grid grid-cols-2 gap-2 sm:grid-cols-4"
            >
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-9 animate-pulse rounded-xl bg-sunken"
                />
              ))}
            </div>
          ) : slotsError ? null : rescheduleSlots.length === 0 ? (
            <div className="rounded-2xl bg-subtle px-4 py-3 text-sm text-body">
              No slots available on {chosenDate || "this date"}. Try another
              date.
            </div>
          ) : (
            <div
              role="group"
              aria-label="Available times"
              className="grid grid-cols-2 gap-2 sm:grid-cols-4"
            >
              {rescheduleSlots.map((s) => (
                <button
                  key={s.startAtUtc}
                  type="button"
                  onClick={() => setSelectedNewSlot(s)}
                  aria-pressed={selectedNewSlot?.startAtUtc === s.startAtUtc}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition hover:shadow-lg ${
                    selectedNewSlot?.startAtUtc === s.startAtUtc
                      ? "border-primary bg-primary text-white"
                      : "border-line-strong bg-canvas text-heading"
                  }`}
                >
                  {formatSlotTime(s.startLocal)}
                </button>
              ))}
            </div>
          )}
          {selectedNewSlot && (
            <button
              type="button"
              onClick={handleReschedule}
              className="rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white"
            >
              Confirm New Time
            </button>
          )}
        </div>
      )}

      {/* Review Panel */}
      {reviewTarget && (
        <div className="landing-card-shadow space-y-4 rounded-3xl border border-mint bg-surface p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-heading">
              Review {reviewTarget.providerDisplayName}
            </h2>
            <button
              type="button"
              onClick={() => setReviewTarget(null)}
              className="text-xs font-semibold text-accent"
            >
              Close
            </button>
          </div>
          <div
            role="group"
            aria-label="Rating from 1 to 5 stars"
            className="flex items-center gap-2"
          >
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                aria-pressed={rating === star}
                aria-label={`${star} star${star === 1 ? "" : "s"}`}
                className={`rounded-full px-3.5 py-1 text-sm font-semibold transition hover:shadow-sm ${
                  rating >= star
                    ? "bg-primary text-white"
                    : "bg-sunken text-body"
                }`}
              >
                {star} ★
              </button>
            ))}
          </div>
          <label
            htmlFor="review-comment"
            className="block text-xs font-semibold text-accent"
          >
            Your review (optional)
          </label>
          <textarea
            id="review-comment"
            rows={2}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Share your experience..."
            className="w-full rounded-2xl border border-line-strong bg-canvas px-4 py-2.5 text-sm"
          />
          <button
            type="button"
            onClick={handleSubmitReview}
            className="rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white"
          >
            Submit Review
          </button>
        </div>
      )}

      {/* Appointment List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((n) => (
            <div key={n} className="h-28 animate-pulse rounded-3xl bg-surface" />
          ))}
        </div>
      ) : appointments.length === 0 ? (
        <div className="rounded-3xl border border-line bg-surface p-10 text-center">
          <p className="text-base font-semibold text-heading">
            {showUpcoming ? "Nothing coming up" : "No appointments found"}
          </p>
          <p className="mt-1 text-sm text-body">
            {showUpcoming
              ? "Browse providers to book your next visit."
              : "Try another filter, or book a new appointment."}
          </p>
        </div>
      ) : (
        <div aria-busy={refreshing} className={`space-y-4 transition-opacity ${refreshing ? "opacity-60" : ""}`}>
          {appointments.map((apt, index) => {
            const isOpen = apt.status === "Pending" || apt.status === "Confirmed";
            const canModify = customerCanChange(apt, now);
            return (
              <article
                key={apt.id}
                style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}
                className="landing-card-shadow animate-fade-up rounded-3xl border border-line bg-surface p-6 transition-colors duration-300 hover:border-line-strong"
              >
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                <div className="flex items-center gap-4">
                <Avatar name={apt.providerDisplayName} url={apt.providerPhotoUrl} size={52} className="rounded-2xl" />
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-accent">
                      {apt.publicReference}
                    </span>
                    <StatusBadge status={apt.status} />
                  </div>
                  <h3 className="text-lg font-semibold text-ink">
                    {apt.serviceNameSnapshot} · {apt.providerDisplayName}
                  </h3>
                  <p className="text-sm text-body">
                    {formatDateTime(apt.startAtUtc)} · {apt.durationMinutesSnapshot} min
                    {apt.priceSnapshot != null ? ` · ${formatPrice(apt.priceSnapshot)}` : ""}
                  </p>
                  {apt.status === "Confirmed" && new Date(apt.startAtUtc).getTime() > now && (
                    <p className="text-xs text-accent">
                      {canModify
                        ? `You can cancel or move it until ${formatDateTime(apt.customerChangeDeadlineUtc)}.`
                        : "Too close to the start to change here. Please contact the provider."}
                    </p>
                  )}
                </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    aria-expanded={openTimeline === apt.id}
                    onClick={() => setOpenTimeline(openTimeline === apt.id ? null : apt.id)}
                    className="rounded-full px-3 py-2 text-xs font-semibold text-accent transition hover:bg-sunken hover:text-heading"
                  >
                    {openTimeline === apt.id ? "Hide details" : "Details"}
                  </button>
                  {canModify && (
                    <>
                      <button
                        type="button"
                        onClick={() => openReschedule(apt)}
                        className="rounded-full border border-line-strong bg-canvas px-4 py-2 text-xs font-semibold text-heading hover:bg-tint"
                      >
                        Reschedule
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCancel(apt.id)}
                        className="rounded-full border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                      >
                        Cancel
                      </button>
                    </>
                  )}
                  {apt.status === "Completed" && apt.hasReview && (
                    <span className="px-2 py-2 text-xs font-semibold text-accent">✓ Reviewed</span>
                  )}
                  {apt.status === "Completed" && !apt.hasReview && (
                    <button
                      type="button"
                      onClick={() => {
                        openReschedule(null);
                        setReviewTarget(apt);
                      }}
                      className="rounded-full bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary-hover"
                    >
                      Leave Review
                    </button>
                  )}
                </div>
                </div>
                {openTimeline === apt.id && (
                  <div className="mt-5 space-y-5 border-t border-line pt-5">
                    <AppointmentTimeline key={`${apt.id}-${apt.updatedAtUtc}`} appointmentId={apt.id} />
                    {isOpen && (
                      <div className="flex flex-wrap gap-2">
                        <AddToCalendar appointment={apt} />
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-center gap-3">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
            className="rounded-full border border-line-strong bg-surface px-4 py-1.5 text-xs font-semibold text-heading disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-xs font-medium text-body">
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage(page + 1)}
            className="rounded-full border border-line-strong bg-surface px-4 py-1.5 text-xs font-semibold text-heading disabled:opacity-40"
          >
            Next
          </button>
        </nav>
      )}
    </div>
  );
}
