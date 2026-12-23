"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { humanizeStatus, StatusBadge } from "@/components/StatusBadge";
import { useAuth } from "@/context/AuthContext";
import { apiFetch, ApiError } from "@/lib/api";
import type {
  AppointmentDto,
  AvailableSlotDto,
  AvailableSlotsResponse,
  PagedResponse,
} from "@/types/api";
import { APPOINTMENT_STATUSES } from "@/types/api";

const STATUS_TABS = ["", ...APPOINTMENT_STATUSES];

export default function MyAppointmentsPage() {
  const { user, isLoading: authLoading } = useAuth();
  const [appointments, setAppointments] = useState<AppointmentDto[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Reschedule state
  const [rescheduleTarget, setRescheduleTarget] =
    useState<AppointmentDto | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [todayDate, setTodayDate] = useState("");
  const [rescheduleSlots, setRescheduleSlots] = useState<AvailableSlotDto[]>(
    []
  );
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [selectedNewSlot, setSelectedNewSlot] =
    useState<AvailableSlotDto | null>(null);
  const [rescheduleReason, setRescheduleReason] = useState("");

  // Review state
  const [reviewTarget, setReviewTarget] = useState<AppointmentDto | null>(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");

  const loadAppointments = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ page: "1", pageSize: "20" });
      if (statusFilter) qs.set("status", statusFilter);
      const res = await apiFetch<PagedResponse<AppointmentDto>>(
        `/api/v1/appointments/mine?${qs.toString()}`,
        { auth: true }
      );
      setAppointments(res.items);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to load appointments."
      );
    } finally {
      setLoading(false);
    }
  }, [user, statusFilter]);

  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    setTodayDate(today);
    setRescheduleDate(today);
  }, []);

  useEffect(() => {
    if (!authLoading && user) {
      void loadAppointments();
    } else if (!authLoading && !user) {
      setLoading(false);
    }
  }, [authLoading, user, loadAppointments]);

  useEffect(() => {
    if (!rescheduleTarget || !rescheduleDate) return;
    let active = true;
    setSelectedNewSlot(null);
    setLoadingSlots(true);
    setSlotsError(null);
    apiFetch<AvailableSlotsResponse>(
      `/api/v1/providers/${rescheduleTarget.providerProfileId}/available-slots?serviceId=${rescheduleTarget.serviceId}&date=${rescheduleDate}`
    )
      .then((res) => {
        if (active) setRescheduleSlots(res.slots);
      })
      .catch((err) => {
        if (!active) return;
        setRescheduleSlots([]);
        setSlotsError(
          err instanceof ApiError
            ? err.message
            : "Failed to load available times."
        );
      })
      .finally(() => {
        if (active) setLoadingSlots(false);
      });

    return () => {
      active = false;
    };
  }, [rescheduleTarget, rescheduleDate]);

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
      setFeedback("Appointment rescheduled.");
      setRescheduleTarget(null);
      setRescheduleReason("");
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
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to submit review."
      );
    }
  };

  if (!authLoading && !user) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-[#eee7e4] bg-white p-10 text-center">
        <h1 className="text-xl font-semibold text-[#322214]">
          Sign in to view your appointments
        </h1>
        <Link
          href="/login"
          className="mt-5 inline-block rounded-full bg-[#322214] px-6 py-2.5 text-sm font-semibold text-white"
        >
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="landing-card-shadow flex flex-col justify-between gap-4 rounded-3xl border border-[#eee7e4] bg-white p-7 sm:flex-row sm:items-center">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#705a49]">
            Customer Dashboard
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-[#322214]">
            My Appointments
          </h1>
        </div>
        <Link
          href="/providers"
          className="rounded-full bg-[#322214] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#4a3728]"
        >
          + Book New Appointment
        </Link>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab || "All"}
            type="button"
            onClick={() => setStatusFilter(tab)}
            aria-pressed={statusFilter === tab}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition hover:shadow-sm ${
              statusFilter === tab
                ? "bg-[#322214] text-white"
                : "bg-white text-[#4e453e] border border-[#eee7e4] hover:bg-[#eadfd5]"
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
        <div className="landing-card-shadow space-y-4 rounded-3xl border border-[#dec1ac] bg-white p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[#322214]">
              Reschedule {rescheduleTarget.publicReference}
            </h2>
            <button
              type="button"
              onClick={() => setRescheduleTarget(null)}
              className="text-xs font-semibold text-[#705a49] hover:text-[#322214]"
            >
              Close
            </button>
          </div>
          <div className="flex flex-wrap items-end gap-4">
            <div>
              <label
                htmlFor="reschedule-date"
                className="mb-1 block text-xs font-semibold text-[#705a49]"
              >
                New date
              </label>
              <input
                id="reschedule-date"
                type="date"
                value={rescheduleDate}
                min={todayDate}
                onChange={(e) => setRescheduleDate(e.target.value)}
                className="rounded-2xl border border-[#d2c4bb] bg-[#fff8f5] px-4 py-2 text-sm"
              />
            </div>
            <div className="min-w-[200px] flex-1">
              <label
                htmlFor="reschedule-reason"
                className="mb-1 block text-xs font-semibold text-[#705a49]"
              >
                Reason (optional)
              </label>
              <input
                id="reschedule-reason"
                type="text"
                value={rescheduleReason}
                onChange={(e) => setRescheduleReason(e.target.value)}
                placeholder="Reason (optional)"
                className="w-full rounded-2xl border border-[#d2c4bb] bg-[#fff8f5] px-4 py-2 text-sm"
              />
            </div>
          </div>
          {slotsError && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
            >
              {slotsError}
            </div>
          )}
          {loadingSlots ? (
            <div
              aria-label="Loading available times"
              className="grid grid-cols-2 gap-2 sm:grid-cols-4"
            >
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-9 animate-pulse rounded-xl bg-[#f3ecea]"
                />
              ))}
            </div>
          ) : rescheduleSlots.length === 0 ? (
            <div className="rounded-2xl bg-[#f9f2ef] px-4 py-3 text-sm text-[#4e453e]">
              No slots available on {rescheduleDate || "this date"}. Try another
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
                      ? "border-[#322214] bg-[#322214] text-white"
                      : "border-[#d2c4bb] bg-[#fff8f5] text-[#322214]"
                  }`}
                >
                  {new Date(s.startLocal).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </button>
              ))}
            </div>
          )}
          {selectedNewSlot && (
            <button
              type="button"
              onClick={handleReschedule}
              className="rounded-full bg-[#322214] px-6 py-2.5 text-sm font-semibold text-white"
            >
              Confirm New Time
            </button>
          )}
        </div>
      )}

      {/* Review Panel */}
      {reviewTarget && (
        <div className="landing-card-shadow space-y-4 rounded-3xl border border-[#dec1ac] bg-white p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[#322214]">
              Review {reviewTarget.providerDisplayName}
            </h2>
            <button
              type="button"
              onClick={() => setReviewTarget(null)}
              className="text-xs font-semibold text-[#705a49]"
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
                    ? "bg-[#322214] text-white"
                    : "bg-[#f3ecea] text-[#4e453e]"
                }`}
              >
                {star} ★
              </button>
            ))}
          </div>
          <label
            htmlFor="review-comment"
            className="block text-xs font-semibold text-[#705a49]"
          >
            Your review (optional)
          </label>
          <textarea
            id="review-comment"
            rows={2}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Share your experience..."
            className="w-full rounded-2xl border border-[#d2c4bb] bg-[#fff8f5] px-4 py-2.5 text-sm"
          />
          <button
            type="button"
            onClick={handleSubmitReview}
            className="rounded-full bg-[#322214] px-6 py-2.5 text-sm font-semibold text-white"
          >
            Submit Review
          </button>
        </div>
      )}

      {/* Appointment List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((n) => (
            <div key={n} className="h-28 animate-pulse rounded-3xl bg-white" />
          ))}
        </div>
      ) : appointments.length === 0 ? (
        <div className="rounded-3xl border border-[#eee7e4] bg-white p-10 text-center">
          <p className="text-base font-semibold text-[#322214]">
            No appointments found
          </p>
          <p className="mt-1 text-sm text-[#4e453e]">
            Browse providers to schedule your first appointment.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {appointments.map((apt, index) => {
            const canModify =
              apt.status === "Pending" || apt.status === "Confirmed";
            return (
              <div
                key={apt.id}
                style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}
                className="landing-card-shadow animate-fade-up flex flex-col justify-between gap-4 rounded-3xl border border-[#eee7e4] bg-white p-6 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg md:flex-row md:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#705a49]">
                      {apt.publicReference}
                    </span>
                    <StatusBadge status={apt.status} />
                  </div>
                  <h3 className="text-lg font-semibold text-[#1e1b1a]">
                    {apt.serviceNameSnapshot} · {apt.providerDisplayName}
                  </h3>
                  <p className="text-sm text-[#4e453e]">
                    {new Date(apt.startAtUtc).toLocaleString()} (
                    {apt.durationMinutesSnapshot} min)
                    {apt.priceSnapshot != null ? ` · $${apt.priceSnapshot}` : ""}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {canModify && (
                    <>
                      <button
                        type="button"
                        onClick={() => setRescheduleTarget(apt)}
                        className="rounded-full border border-[#d2c4bb] bg-[#fff8f5] px-4 py-2 text-xs font-semibold text-[#322214] hover:bg-[#eadfd5]"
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
                  {apt.status === "Completed" && (
                    <button
                      type="button"
                      onClick={() => setReviewTarget(apt)}
                      className="rounded-full bg-[#322214] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4a3728]"
                    >
                      Leave Review
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
