"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { AddToCalendar } from "@/components/AddToCalendar";
import { DateStrip } from "@/components/DateStrip";
import { Icon } from "@/components/Icon";
import { notifyNotificationsChanged } from "@/components/NotificationBell";
import { useAuth } from "@/context/AuthContext";
import { apiFetch, ApiError } from "@/lib/api";
import {
  formatDateTime,
  formatPrice,
  formatSlotTime,
  parseDateKey,
} from "@/lib/format";
import { sizedImageUrl } from "@/lib/images";
import { loginHref } from "@/lib/navigation";
import { describeNotice } from "@/lib/policy";
import type {
  AppointmentDto,
  AvailabilitySummaryResponse,
  AvailableSlotDto,
  AvailableSlotsResponse,
  PagedResponse,
  ProviderProfileDto,
  ProviderReviewsResponse,
  ProviderScheduleDto,
  ServiceDto,
} from "@/types/api";

const SUMMARY_DAYS = 21;
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Hour of day on the provider's clock. */
const slotHour = (slot: AvailableSlotDto) => Number(slot.startLocal.slice(11, 13));

export default function ProviderDetailPage() {
  const params = useParams<{ id: string }>();
  const providerId = Number(params.id);
  const router = useRouter();
  const { user } = useAuth();

  const [provider, setProvider] = useState<ProviderProfileDto | null>(null);
  const [services, setServices] = useState<ServiceDto[]>([]);
  const [schedule, setSchedule] = useState<ProviderScheduleDto | null>(null);
  const [reviews, setReviews] = useState<ProviderReviewsResponse | null>(null);

  // Deep links (?service=&date=) restore the choice, e.g. after signing in.
  const searchParams = useSearchParams();
  const [initialService] = useState(searchParams.get("service"));
  const [selectedServiceId, setSelectedServiceId] = useState<number | null>(null);
  const [pickedDate, setPickedDate] = useState(searchParams.get("date") ?? "");
  const [summary, setSummary] = useState<AvailabilitySummaryResponse | null>(null);
  const [slotResult, setSlotResult] = useState<{
    key: string;
    slots: AvailableSlotDto[];
    error: string | null;
  } | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<AvailableSlotDto | null>(
    null
  );
  const [customerNote, setCustomerNote] = useState("");
  const [booked, setBooked] = useState<AppointmentDto | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const [loading, setLoading] = useState(true);
  const [booking, setBooking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [servicesError, setServicesError] = useState<string | null>(null);
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [reviewsError, setReviewsError] = useState<string | null>(null);

  useEffect(() => {
    if (!Number.isFinite(providerId)) return;

    let active = true;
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
          const wanted = Number(initialService);
          const initial = res.items.find((svc) => svc.id === wanted) ?? res.items[0];
          if (initial) setSelectedServiceId(initial.id);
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
  }, [providerId, initialService]);

  useEffect(() => {
    if (!selectedServiceId) return;
    let active = true;
    apiFetch<AvailabilitySummaryResponse>(
      `/api/v1/providers/${providerId}/availability-summary?serviceId=${selectedServiceId}&days=${SUMMARY_DAYS}`
    )
      .then((res) => active && setSummary(res))
      .catch(() => active && setSummary(null));
    return () => {
      active = false;
    };
  }, [providerId, selectedServiceId, refreshKey]);

  // Until the visitor picks a day, show the first one that has an opening.
  const activeSummary = summary?.serviceId === selectedServiceId ? summary : null;
  const today = activeSummary?.days[0]?.date ?? "";
  const selectedDate =
    pickedDate || activeSummary?.nextAvailable?.startLocal.slice(0, 10) || today;

  const slotKey =
    selectedServiceId && selectedDate
      ? `serviceId=${selectedServiceId}&date=${selectedDate}`
      : null;

  useEffect(() => {
    if (!slotKey) return;
    let active = true;
    apiFetch<AvailableSlotsResponse>(
      `/api/v1/providers/${providerId}/available-slots?${slotKey}`
    )
      .then((res) => {
        if (active) setSlotResult({ key: slotKey, slots: res.slots, error: null });
      })
      .catch((err) => {
        if (!active) return;
        setSlotResult({
          key: slotKey,
          slots: [],
          error: err instanceof ApiError ? err.message : "Failed to load available times.",
        });
      });
    return () => {
      active = false;
    };
  }, [providerId, slotKey, refreshKey]);

  const loadingSlots = slotResult?.key !== slotKey;
  const slots = loadingSlots ? [] : (slotResult?.slots ?? []);

  const chooseService = (id: number) => {
    setSelectedServiceId(id);
    setSelectedSlot(null);
  };
  const chooseDate = (date: string) => {
    setPickedDate(date);
    setSelectedSlot(null);
  };

  const handleBook = async () => {
    if (!selectedServiceId || !selectedSlot) return;
    if (!user) {
      router.push(
        loginHref(`/providers/${providerId}?service=${selectedServiceId}&date=${selectedDate}`)
      );
      return;
    }

    setBooking(true);
    setError(null);
    setBooked(null);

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
      setBooked(created);
      setCustomerNote("");
      notifyNotificationsChanged();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not complete booking."
      );
    } finally {
      // Refresh either way: the slot is now taken, by this visitor or someone else.
      setSelectedSlot(null);
      setRefreshKey((n) => n + 1);
      setBooking(false);
    }
  };

  const validId = Number.isFinite(providerId);
  if (loading && validId) {
    return (
      <div className="space-y-6">
        <div className="h-44 animate-pulse rounded-3xl bg-surface" />
        <div className="h-80 animate-pulse rounded-3xl bg-surface" />
      </div>
    );
  }

  if (!provider) {
    return (
      <div className="mx-auto max-w-lg space-y-4 rounded-3xl border border-line bg-surface p-10 text-center">
        <p role="alert" className="text-lg font-semibold text-heading">
          {validId ? (error ?? "Provider not found") : "Invalid provider link."}
        </p>
        <Link
          href="/providers"
          className="inline-block rounded-full bg-primary px-5 py-2 text-sm font-semibold text-white transition hover:bg-primary-hover hover:shadow-lg"
        >
          Back to Directory
        </Link>
      </div>
    );
  }

  const selectedService = services.find((s) => s.id === selectedServiceId);
  const nextAvailable = activeSummary?.nextAvailable;
  const cannotBook = user?.role === "Provider";
  const dayLabel = selectedDate
    ? parseDateKey(selectedDate).toLocaleDateString(undefined, {
        weekday: "long",
        month: "long",
        day: "numeric",
      })
    : "this date";
  const slotGroups = [
    { label: "Morning", items: slots.filter((x) => slotHour(x) < 12) },
    { label: "Afternoon", items: slots.filter((x) => slotHour(x) >= 12 && slotHour(x) < 17) },
    { label: "Evening", items: slots.filter((x) => slotHour(x) >= 17) },
  ].filter((group) => group.items.length > 0);

  return (
    <div className="space-y-8 animate-fade-up">
      {/* Provider Hero Card */}
      <section className="landing-card-shadow rounded-3xl border border-line bg-surface p-7 sm:p-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <Link
              href="/providers"
              className="text-xs font-semibold text-accent hover:text-heading"
            >
              ← All Providers
            </Link>
            <div className="mt-3 flex items-center gap-4">
              <Avatar name={provider.displayName} url={provider.photoUrl} size={72} className="rounded-3xl" />
              <h1 className="text-3xl font-semibold text-heading">
                {provider.displayName}
              </h1>
            </div>
            <p className="mt-3 max-w-2xl text-sm text-body">
              {provider.description || "Verified appointment provider."}
            </p>
            <div className="mt-3 flex flex-wrap gap-2 text-xs text-body">
              <span className="rounded-full bg-tint px-3 py-1 font-semibold text-heading">
                Time Zone: {provider.timeZoneId}
              </span>
              {provider.address && (
                <span className="rounded-full bg-sunken px-3 py-1">
                  {provider.address}
                </span>
              )}
              {provider.phoneNumber && (
                <span className="rounded-full bg-sunken px-3 py-1">
                  {provider.phoneNumber}
                </span>
              )}
            </div>
          </div>

          {reviews && (
            <div className="rounded-2xl bg-subtle px-5 py-4 text-center">
              <p className="text-2xl font-bold text-heading">
                {reviews.totalCount > 0 ? `${reviews.averageRating.toFixed(1)} ★` : "New"}
              </p>
              <p className="text-xs text-body">
                {reviews.totalCount} review{reviews.totalCount === 1 ? "" : "s"}
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Main Booking Split */}
      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left: Service + Date + Slot Picker */}
        <section className="landing-card-shadow min-w-0 space-y-6 rounded-3xl border border-line bg-surface p-5 sm:p-7 lg:col-span-8">
          <h2 className="text-xl font-semibold text-heading">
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
          {booked && (
            <div
              role="status"
              aria-live="polite"
              className="animate-pop space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-800"
            >
              <div className="flex items-start gap-3">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100">
                  <Icon name="check" />
                </span>
                <div>
                  <p className="font-semibold">Request sent to {booked.providerDisplayName}</p>
                  <p>
                    {booked.serviceNameSnapshot} on{" "}
                    {formatDateTime(booked.startAtUtc, booked.providerTimeZoneId)} · {booked.publicReference}.
                    You&apos;ll be notified as soon as it&apos;s confirmed.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <AddToCalendar appointment={booked} />
                <Link href="/appointments" className="px-2 text-xs font-semibold underline">
                  View my appointments →
                </Link>
              </div>
            </div>
          )}

          {/* Step 1: Service */}
          <div>
            <p
              id="service-step-label"
              className="block text-xs font-semibold uppercase tracking-wider text-accent"
            >
              1. Choose Service
            </p>
            {servicesError && (
              <p role="alert" className="mt-2 text-sm text-red-700">
                {servicesError}
              </p>
            )}
            {services.length === 0 ? (
              <p className="mt-2 text-sm text-body">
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
                      onClick={() => chooseService(svc.id)}
                      aria-pressed={active}
                      style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }}
                      className={`animate-fade-up flex flex-col rounded-2xl border p-4 text-left transition hover:shadow-lg ${
                        active
                          ? "border-primary bg-tint/60"
                          : "border-line bg-canvas hover:border-line-strong"
                      }`}
                    >
                      {svc.imageUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={sizedImageUrl(svc.imageUrl, 720, 360)}
                          alt=""
                          loading="lazy"
                          className="mb-3 aspect-2/1 w-full rounded-xl bg-sunken object-cover"
                        />
                      )}
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-ink">
                          {svc.name}
                        </span>
                        <span className="text-xs font-semibold text-heading">
                          {formatPrice(svc.price)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-accent">
                        {svc.categoryName} · {svc.durationMinutes} min
                      </p>
                      {svc.description && (
                        <p className="mt-1.5 line-clamp-2 text-xs text-body">{svc.description}</p>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Step 2: Date */}
          {services.length > 0 && (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="booking-date"
                  className="block text-xs font-semibold uppercase tracking-wider text-accent"
                >
                  2. Select Date
                </label>
                <input
                  id="booking-date"
                  type="date"
                  value={selectedDate}
                  min={today}
                  onChange={(e) => chooseDate(e.target.value)}
                  className="ui-input rounded-full px-3.5 py-1.5 text-xs font-medium text-ink"
                />
              </div>
              {activeSummary ? (
                <div className="mt-2.5 space-y-2.5">
                  {nextAvailable ? (
                    <button
                      type="button"
                      onClick={() => {
                        setPickedDate(nextAvailable.startLocal.slice(0, 10));
                        setSelectedSlot(nextAvailable);
                      }}
                      className="inline-flex items-center gap-2 rounded-full bg-tint px-3.5 py-1.5 text-xs font-semibold text-heading transition hover:shadow-md"
                    >
                      <Icon name="spark" className="h-3.5 w-3.5" />
                      Next available:{" "}
                      {parseDateKey(nextAvailable.startLocal.slice(0, 10)).toLocaleDateString(undefined, {
                        weekday: "short",
                        month: "short",
                        day: "numeric",
                      })}{" "}
                      at {formatSlotTime(nextAvailable.startLocal)}
                    </button>
                  ) : (
                    <p className="text-sm text-body">
                      Fully booked for the next {SUMMARY_DAYS} days. Pick a later date above.
                    </p>
                  )}
                  <DateStrip days={activeSummary.days} selected={selectedDate} onSelect={chooseDate} />
                </div>
              ) : (
                <div className="skeleton mt-2.5 h-20" aria-hidden="true" />
              )}
            </div>
          )}

          {/* Step 3: Available Slots */}
          {services.length > 0 && (
            <div>
              <p
                id="slot-step-label"
                className="block text-xs font-semibold uppercase tracking-wider text-accent"
              >
                3. Pick an Available Time ({provider.timeZoneId.replace(/_/g, " ")})
              </p>
              {loadingSlots ? (
                <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {[1, 2, 3, 4].map((n) => (
                    <div
                      key={n}
                      className="h-10 animate-pulse rounded-xl bg-sunken"
                    />
                  ))}
                </div>
              ) : slotResult?.error ? (
                <p role="alert" className="mt-2 text-sm text-red-700">
                  {slotResult.error}
                </p>
              ) : slots.length === 0 ? (
                <p className="mt-2 rounded-2xl bg-subtle px-4 py-3 text-sm text-body">
                  No open slots on {dayLabel}. Try another date.
                </p>
              ) : (
                <div role="group" aria-labelledby="slot-step-label" className="mt-3 space-y-4">
                  {slotGroups.map((group) => (
                    <div key={group.label}>
                      <p className="mb-2 text-xs font-medium text-faint">{group.label}</p>
                      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
                        {group.items.map((slot) => {
                          const isSelected = selectedSlot?.startAtUtc === slot.startAtUtc;
                          return (
                            <button
                              key={slot.startAtUtc}
                              type="button"
                              onClick={() => setSelectedSlot(slot)}
                              aria-pressed={isSelected}
                              className={`rounded-xl border px-2 py-2.5 text-sm font-semibold transition active:scale-[0.97] ${
                                isSelected
                                  ? "border-primary bg-primary text-white shadow-md"
                                  : "border-line-strong bg-canvas text-heading hover:border-brand hover:bg-tint"
                              }`}
                            >
                              {formatSlotTime(slot.startLocal)}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Step 4: Note & Confirm */}
          {selectedSlot && selectedService && (
            <div className="animate-slide-up space-y-4 rounded-2xl border border-mint bg-subtle p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase text-accent">
                    Selected Summary
                  </p>
                  <p className="text-sm font-semibold text-ink">
                    {selectedService.name} · {dayLabel} at {formatSlotTime(selectedSlot.startLocal)}
                  </p>
                  {Intl.DateTimeFormat().resolvedOptions().timeZone !== provider.timeZoneId && (
                    <p className="mt-0.5 text-xs text-accent">
                      {formatDateTime(selectedSlot.startAtUtc)} in your time zone
                    </p>
                  )}
                </div>
                <span className="rounded-full bg-tint px-3 py-1 text-xs font-semibold text-heading">
                  {selectedService.durationMinutes} min · {formatPrice(selectedService.price)}
                </span>
              </div>

              <label
                htmlFor="customer-note"
                className="block text-xs font-semibold text-accent"
              >
                Note for the provider (optional)
              </label>
              <textarea
                id="customer-note"
                rows={2}
                maxLength={1000}
                value={customerNote}
                onChange={(e) => setCustomerNote(e.target.value)}
                placeholder="Optional note for the provider..."
                className="w-full rounded-2xl border border-line-strong bg-surface px-3.5 py-2 text-sm focus:border-primary focus:outline-none"
              />

              <button
                type="button"
                disabled={booking || cannotBook}
                onClick={handleBook}
                className="ui-btn-primary w-full rounded-full py-3 text-sm font-semibold disabled:opacity-50"
              >
                {cannotBook
                  ? "Booking needs a customer account"
                  : !user
                    ? "Sign in to book"
                    : booking
                      ? "Sending request..."
                      : "Request booking"}
              </button>
              <p className="text-center text-xs text-accent">
                {describeNotice(provider.cancellationNoticeHours)}
              </p>
            </div>
          )}
        </section>

        {/* Right: Weekly Hours & Reviews */}
        <aside className="min-w-0 space-y-6 lg:col-span-4">
          <div className="landing-card-shadow rounded-3xl border border-line bg-surface p-6">
            <h3 className="text-base font-semibold text-heading">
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
                    className="flex items-center justify-between rounded-xl bg-canvas px-3 py-2"
                  >
                    <span className="font-semibold text-heading">
                      {DAY_NAMES[w.dayOfWeek] ?? w.dayOfWeek}
                    </span>
                    <span className="text-xs text-body">
                      {w.startLocalTime.slice(0, 5)} –{" "}
                      {w.endLocalTime.slice(0, 5)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-xs text-body">
                No weekly schedule published yet.
              </p>
            )}
          </div>

          <div className="landing-card-shadow rounded-3xl border border-line bg-surface p-6">
            <h3 className="text-base font-semibold text-heading">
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
                    className="rounded-2xl bg-canvas p-3.5 text-sm"
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 font-semibold text-ink">
                        <Avatar name={r.customerName} url={r.customerPhotoUrl} size={28} />
                        {r.customerName}
                      </span>
                      <span className="text-xs font-bold text-heading">
                        {r.rating} ★
                      </span>
                    </div>
                    {r.comment && (
                      <p className="mt-1 text-xs text-body">{r.comment}</p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-xs text-body">No reviews yet.</p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
