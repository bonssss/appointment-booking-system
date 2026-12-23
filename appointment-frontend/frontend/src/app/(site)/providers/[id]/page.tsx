"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch, ApiError } from "@/lib/api";
import type {
  AppointmentDto,
  AvailableSlotDto,
  AvailableSlotsResponse,
  PagedResponse,
  ProviderProfileDto,
  ProviderReviewsResponse,
  ProviderScheduleDto,
  ServiceDto,
} from "@/types/api";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function ProviderDetailPage() {
  const params = useParams<{ id: string }>();
  const providerId = Number(params.id);
  const router = useRouter();
  const { user } = useAuth();

  const [provider, setProvider] = useState<ProviderProfileDto | null>(null);
  const [services, setServices] = useState<ServiceDto[]>([]);
  const [schedule, setSchedule] = useState<ProviderScheduleDto | null>(null);
  const [reviews, setReviews] = useState<ProviderReviewsResponse | null>(null);

  const [selectedServiceId, setSelectedServiceId] = useState<number | null>(null);
  const [selectedDate, setSelectedDate] = useState("");
  const [todayDate, setTodayDate] = useState("");
  const [slots, setSlots] = useState<AvailableSlotDto[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<AvailableSlotDto | null>(
    null
  );
  const [customerNote, setCustomerNote] = useState("");

  const [loading, setLoading] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [booking, setBooking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [servicesError, setServicesError] = useState<string | null>(null);
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [reviewsError, setReviewsError] = useState<string | null>(null);

  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    setTodayDate(today);
    setSelectedDate(today);
  }, []);

  useEffect(() => {
    if (!Number.isFinite(providerId)) {
      setError("Invalid provider link.");
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setError(null);
    setServicesError(null);
    setScheduleError(null);
    setReviewsError(null);
    setProvider(null);
    setServices([]);
    setSchedule(null);
    setReviews(null);
    setSelectedServiceId(null);
    setSelectedSlot(null);

    const loadProvider = async () => {
      try {
        // The profile is critical: render the page (or a real error) from it.
        const profile = await apiFetch<ProviderProfileDto>(
          `/api/v1/providers/${providerId}`
        );
        if (!active) return;
        setProvider(profile);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof ApiError ? err.message : "Failed to load provider."
        );
        return;
      } finally {
        if (active) setLoading(false);
      }

      // Everything below is optional and loads independently, so a failed
      // reviews/schedule request never turns into "Provider not found".
      apiFetch<PagedResponse<ServiceDto>>(
        `/api/v1/services?providerId=${providerId}&page=1&pageSize=50`
      )
        .then((res) => {
          if (!active) return;
          setServices(res.items);
          if (res.items.length > 0) setSelectedServiceId(res.items[0].id);
        })
        .catch((err) => {
          if (active) {
            setServicesError(
              err instanceof ApiError
                ? err.message
                : "Failed to load services."
            );
          }
        });

      apiFetch<ProviderScheduleDto>(
        `/api/v1/providers/${providerId}/availability`
      )
        .then((res) => {
          if (active) setSchedule(res);
        })
        .catch((err) => {
          if (active) {
            setScheduleError(
              err instanceof ApiError
                ? err.message
                : "Failed to load availability."
            );
          }
        });

      apiFetch<ProviderReviewsResponse>(
        `/api/v1/providers/${providerId}/reviews?page=1&pageSize=10`
      )
        .then((res) => {
          if (active) setReviews(res);
        })
        .catch((err) => {
          if (active) {
            setReviewsError(
              err instanceof ApiError ? err.message : "Failed to load reviews."
            );
          }
        });
    };

    void loadProvider();

    return () => {
      active = false;
    };
  }, [providerId]);

  useEffect(() => {
    if (!selectedServiceId || !selectedDate || !Number.isFinite(providerId)) {
      return;
    }
    let active = true;
    setLoadingSlots(true);
    setSelectedSlot(null);

    apiFetch<AvailableSlotsResponse>(
      `/api/v1/providers/${providerId}/available-slots?serviceId=${selectedServiceId}&date=${selectedDate}`
    )
      .then((res) => {
        if (active) setSlots(res.slots);
      })
      .catch(() => {
        if (active) setSlots([]);
      })
      .finally(() => {
        if (active) setLoadingSlots(false);
      });

    return () => {
      active = false;
    };
  }, [providerId, selectedServiceId, selectedDate]);

  const handleBook = async () => {
    if (!selectedServiceId || !selectedSlot) return;
    if (!user) {
      router.push("/login");
      return;
    }

    setBooking(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const created = await apiFetch<AppointmentDto>("/api/v1/appointments", {
        method: "POST",
        auth: true,
        body: JSON.stringify({
          serviceId: selectedServiceId,
          startAtUtc: selectedSlot.startAtUtc,
          customerNote: customerNote.trim() || null,
        }),
      });

      setSuccessMsg(
        `Appointment ${created.publicReference} booked! Confirmation sent.`
      );
      setSelectedSlot(null);
      setCustomerNote("");

      // Refresh slots so booked slot disappears immediately.
      const updated = await apiFetch<AvailableSlotsResponse>(
        `/api/v1/providers/${providerId}/available-slots?serviceId=${selectedServiceId}&date=${selectedDate}`
      );
      setSlots(updated.slots);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not complete booking."
      );
    } finally {
      setBooking(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-44 animate-pulse rounded-3xl bg-white" />
        <div className="h-80 animate-pulse rounded-3xl bg-white" />
      </div>
    );
  }

  if (!provider) {
    return (
      <div className="mx-auto max-w-lg space-y-4 rounded-3xl border border-[#eee7e4] bg-white p-10 text-center">
        <p role="alert" className="text-lg font-semibold text-[#322214]">
          {error ?? "Provider not found"}
        </p>
        <Link
          href="/providers"
          className="inline-block rounded-full bg-[#322214] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#4a3728] hover:shadow-lg"
        >
          Back to Directory
        </Link>
      </div>
    );
  }

  const selectedService = services.find((s) => s.id === selectedServiceId);

  return (
    <div className="space-y-8 animate-fade-up">
      {/* Provider Hero Card */}
      <section className="landing-card-shadow rounded-3xl border border-[#eee7e4] bg-white p-7 sm:p-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <Link
              href="/providers"
              className="text-xs font-semibold text-[#705a49] hover:text-[#322214]"
            >
              ← All Providers
            </Link>
            <h1 className="mt-2 text-3xl font-semibold text-[#322214]">
              {provider.displayName}
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-[#4e453e]">
              {provider.description || "Verified appointment provider."}
            </p>
            <div className="mt-3 flex flex-wrap gap-2 text-xs text-[#4e453e]">
              <span className="rounded-full bg-[#eadfd5] px-3 py-1 font-semibold text-[#322214]">
                Time Zone: {provider.timeZoneId}
              </span>
              {provider.address && (
                <span className="rounded-full bg-[#f3ecea] px-3 py-1">
                  {provider.address}
                </span>
              )}
              {provider.phoneNumber && (
                <span className="rounded-full bg-[#f3ecea] px-3 py-1">
                  {provider.phoneNumber}
                </span>
              )}
            </div>
          </div>

          {reviews && (
            <div className="rounded-2xl bg-[#f9f2ef] px-5 py-4 text-center">
              <p className="text-2xl font-bold text-[#322214]">
                {reviews.totalCount > 0 ? `${reviews.averageRating} ★` : "New"}
              </p>
              <p className="text-xs text-[#4e453e]">
                {reviews.totalCount} review{reviews.totalCount === 1 ? "" : "s"}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Main Booking Split */}
      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left: Service + Date + Slot Picker */}
        <section className="landing-card-shadow space-y-6 rounded-3xl border border-[#eee7e4] bg-white p-7 lg:col-span-8">
          <h2 className="text-xl font-semibold text-[#322214]">
            Book an appointment
          </h2>

          {error && (
            <div
              role="alert"
              className="animate-fade-in rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}
          {successMsg && (
            <div
              role="status"
              aria-live="polite"
              className="animate-pop rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
            >
              {successMsg}{" "}
              <Link href="/appointments" className="font-semibold underline">
                View My Appointments →
              </Link>
            </div>
          )}

          {/* Step 1: Service */}
          <div>
            <p
              id="service-step-label"
              className="block text-xs font-semibold uppercase tracking-wider text-[#705a49]"
            >
              1. Choose Service
            </p>
            {servicesError && (
              <p role="alert" className="mt-2 text-sm text-red-700">
                {servicesError}
              </p>
            )}
            {services.length === 0 ? (
              <p className="mt-2 text-sm text-[#4e453e]">
                This provider has not published any active services yet.
              </p>
            ) : (
              <div
                role="group"
                aria-labelledby="service-step-label"
                className="mt-2.5 grid gap-3 sm:grid-cols-2"
              >
                {services.map((svc, index) => {
                  const active = svc.id === selectedServiceId;
                  return (
                    <button
                      key={svc.id}
                      type="button"
                      onClick={() => setSelectedServiceId(svc.id)}
                      aria-pressed={active}
                      style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }}
                      className={`animate-fade-up rounded-2xl border p-4 text-left transition hover:shadow-lg ${
                        active
                          ? "border-[#322214] bg-[#eadfd5]/60"
                          : "border-[#eee7e4] bg-[#fff8f5] hover:border-[#d2c4bb]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#1e1b1a]">
                          {svc.name}
                        </span>
                        <span className="text-xs font-semibold text-[#322214]">
                          {svc.price != null ? `$${svc.price}` : "Free"}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#705a49]">
                        {svc.categoryName} · {svc.durationMinutes} min
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Step 2: Date */}
          {services.length > 0 && (
            <div>
              <label
                htmlFor="booking-date"
                className="block text-xs font-semibold uppercase tracking-wider text-[#705a49]"
              >
                2. Select Date
              </label>
              <input
                id="booking-date"
                type="date"
                value={selectedDate}
                min={todayDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="mt-2 rounded-2xl border border-[#d2c4bb] bg-[#fff8f5] px-4 py-2.5 text-sm font-medium text-[#1e1b1a] focus:border-[#322214] focus:bg-white focus:outline-none"
              />
            </div>
          )}

          {/* Step 3: Available Slots */}
          {services.length > 0 && (
            <div>
              <p
                id="slot-step-label"
                className="block text-xs font-semibold uppercase tracking-wider text-[#705a49]"
              >
                3. Pick an Available Time ({provider.timeZoneId})
              </p>
              {loadingSlots ? (
                <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {[1, 2, 3, 4].map((n) => (
                    <div
                      key={n}
                      className="h-10 animate-pulse rounded-xl bg-[#f3ecea]"
                    />
                  ))}
                </div>
              ) : slots.length === 0 ? (
                <p className="mt-2 rounded-2xl bg-[#f9f2ef] px-4 py-3 text-sm text-[#4e453e]">
                  No open slots available on {selectedDate}. Try another date.
                </p>
              ) : (
                <div
                  role="group"
                  aria-labelledby="slot-step-label"
                  className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4"
                >
                  {slots.map((slot) => {
                    const isSelected =
                      selectedSlot?.startAtUtc === slot.startAtUtc;
                    const localTime = new Date(slot.startLocal).toLocaleTimeString(
                      [],
                      { hour: "2-digit", minute: "2-digit" }
                    );
                    return (
                      <button
                        key={slot.startAtUtc}
                        type="button"
                        onClick={() => setSelectedSlot(slot)}
                        aria-pressed={isSelected}
                        className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition hover:shadow-lg active:scale-[0.98] ${
                          isSelected
                            ? "border-[#322214] bg-[#322214] text-white shadow-sm"
                            : "border-[#d2c4bb] bg-[#fff8f5] text-[#322214] hover:bg-[#eadfd5]"
                        }`}
                      >
                        {localTime}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Step 4: Note & Confirm */}
          {selectedSlot && selectedService && (
            <div className="space-y-4 rounded-2xl border border-[#dec1ac] bg-[#f9f2ef] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase text-[#705a49]">
                    Selected Summary
                  </p>
                  <p className="text-sm font-semibold text-[#1e1b1a]">
                    {selectedService.name} ·{" "}
                    {new Date(selectedSlot.startLocal).toLocaleString()}
                  </p>
                </div>
                <span className="rounded-full bg-[#eadfd5] px-3 py-1 text-xs font-semibold text-[#322214]">
                  {selectedService.durationMinutes} min
                </span>
              </div>

              <label
                htmlFor="customer-note"
                className="block text-xs font-semibold text-[#705a49]"
              >
                Note for the provider (optional)
              </label>
              <textarea
                id="customer-note"
                rows={2}
                value={customerNote}
                onChange={(e) => setCustomerNote(e.target.value)}
                placeholder="Optional note for the provider..."
                className="w-full rounded-2xl border border-[#d2c4bb] bg-white px-3.5 py-2 text-sm focus:border-[#322214] focus:outline-none"
              />

              <button
                type="button"
                disabled={booking}
                onClick={handleBook}
                className="w-full rounded-full bg-[#322214] py-3 text-sm font-semibold text-white transition hover:bg-[#4a3728] disabled:opacity-50"
              >
                {user
                  ? booking
                    ? "Confirming booking..."
                    : "Confirm Booking"
                  : "Sign in to Confirm Booking"}
              </button>
            </div>
          )}
        </section>

        {/* Right: Weekly Hours & Reviews */}
        <aside className="space-y-6 lg:col-span-4">
          <div className="landing-card-shadow rounded-3xl border border-[#eee7e4] bg-white p-6">
            <h3 className="text-base font-semibold text-[#322214]">
              Weekly Working Hours
            </h3>
            {scheduleError ? (
              <p role="alert" className="mt-3 text-xs text-red-700">
                {scheduleError}
              </p>
            ) : schedule && schedule.weeklyAvailability.length > 0 ? (
              <ul className="mt-4 space-y-2 text-sm">
                {schedule.weeklyAvailability.map((w) => (
                  <li
                    key={w.id}
                    className="flex items-center justify-between rounded-xl bg-[#fff8f5] px-3 py-2"
                  >
                    <span className="font-semibold text-[#322214]">
                      {DAY_NAMES[w.dayOfWeek] ?? w.dayOfWeek}
                    </span>
                    <span className="text-xs text-[#4e453e]">
                      {w.startLocalTime.slice(0, 5)} –{" "}
                      {w.endLocalTime.slice(0, 5)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-xs text-[#4e453e]">
                No weekly schedule published yet.
              </p>
            )}
          </div>

          <div className="landing-card-shadow rounded-3xl border border-[#eee7e4] bg-white p-6">
            <h3 className="text-base font-semibold text-[#322214]">
              Customer Reviews
            </h3>
            {reviewsError ? (
              <p role="alert" className="mt-3 text-xs text-red-700">
                {reviewsError}
              </p>
            ) : reviews && reviews.items.length > 0 ? (
              <div className="mt-4 space-y-3">
                {reviews.items.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-2xl bg-[#fff8f5] p-3.5 text-sm"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#1e1b1a]">
                        {r.customerName}
                      </span>
                      <span className="text-xs font-bold text-[#322214]">
                        {r.rating} ★
                      </span>
                    </div>
                    {r.comment && (
                      <p className="mt-1 text-xs text-[#4e453e]">{r.comment}</p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-xs text-[#4e453e]">No reviews yet.</p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
