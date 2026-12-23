"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch, ApiError } from "@/lib/api";
import type { NotificationDto, PagedResponse } from "@/types/api";

/** Routes related notifications to the screen where the entity can be viewed. */
function notificationHref(notification: NotificationDto): string | null {
  if (notification.relatedEntityId == null) return null;
  const type = notification.type.toLowerCase();
  if (
    type.includes("appointment") ||
    type.includes("booking") ||
    type.includes("review")
  ) {
    return "/appointments";
  }
  if (type.includes("provider")) {
    return `/providers/${notification.relatedEntityId}`;
  }
  return null;
}

export default function NotificationsPage() {
  const { user, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const [items, setItems] = useState<NotificationDto[]>([]);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await apiFetch<PagedResponse<NotificationDto>>(
        `/api/v1/notifications?unreadOnly=${unreadOnly}&page=1&pageSize=30`,
        { auth: true }
      );
      setItems(res.items);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to load notifications."
      );
    } finally {
      setLoading(false);
    }
  }, [user, unreadOnly]);

  useEffect(() => {
    if (!authLoading && user) {
      void load();
    } else if (!authLoading && !user) {
      setLoading(false);
    }
  }, [authLoading, user, load]);

  const markAsRead = async (id: number) => {
    try {
      const updated = await apiFetch<NotificationDto>(
        `/api/v1/notifications/${id}/read`,
        { method: "PATCH", auth: true }
      );
      setItems((prev) => prev.map((n) => (n.id === id ? updated : n)));
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to update notification."
      );
    }
  };

  const markAllAsRead = async () => {
    const unread = items.filter((item) => !item.isRead);
    if (unread.length === 0 || markingAll) return;
    setMarkingAll(true);
    setError(null);
    setSuccess(null);
    try {
      // Only a per-notification PATCH endpoint exists, so issue one per unread.
      const results = await Promise.allSettled(
        unread.map((item) =>
          apiFetch<NotificationDto>(
            `/api/v1/notifications/${item.id}/read`,
            { method: "PATCH", auth: true }
          )
        )
      );
      const updatedById = new Map<number, NotificationDto>();
      let failed = 0;
      results.forEach((result, index) => {
        if (result.status === "fulfilled") {
          updatedById.set(unread[index].id, result.value);
        } else {
          failed += 1;
        }
      });
      setItems((prev) => prev.map((n) => updatedById.get(n.id) ?? n));
      if (failed > 0) {
        setError(`Marked ${unread.length - failed} as read; ${failed} failed.`);
      } else {
        setSuccess("All notifications marked as read.");
      }
    } finally {
      setMarkingAll(false);
    }
  };

  const unreadCount = items.filter((item) => !item.isRead).length;

  if (!authLoading && !user) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-[#eee7e4] bg-white p-10 text-center">
        <h1 className="text-xl font-semibold text-[#322214]">
          Sign in to view notifications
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
    <div className="space-y-6 animate-fade-in">
      <div className="landing-card-shadow flex flex-col justify-between gap-4 rounded-3xl border border-[#eee7e4] bg-white p-7 sm:flex-row sm:items-center">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#705a49]">
            Activity Feed
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-[#322214]">
            Notifications
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setUnreadOnly(false)}
            aria-pressed={!unreadOnly}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition hover:shadow-sm ${
              !unreadOnly
                ? "bg-[#322214] text-white"
                : "bg-[#f3ecea] text-[#4e453e]"
            }`}
          >
            All
          </button>
          <button
            type="button"
            onClick={() => setUnreadOnly(true)}
            aria-pressed={unreadOnly}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition hover:shadow-sm ${
              unreadOnly
                ? "bg-[#322214] text-white"
                : "bg-[#f3ecea] text-[#4e453e]"
            }`}
          >
            Unread Only
          </button>
          <button
            type="button"
            onClick={() => void markAllAsRead()}
            disabled={unreadCount === 0 || markingAll}
            className="rounded-full border border-[#d2c4bb] bg-white px-4 py-1.5 text-xs font-semibold text-[#322214] transition hover:bg-[#eadfd5] hover:shadow-sm disabled:opacity-40"
          >
            {markingAll ? "Marking..." : "Mark all as read"}
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="animate-fade-in rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}
      {success && (
        <div
          role="status"
          aria-live="polite"
          className="animate-pop rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          {success}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((n) => (
            <div key={n} className="h-24 animate-pulse rounded-3xl bg-white" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl border border-[#eee7e4] bg-white p-10 text-center">
          <p className="text-base font-semibold text-[#322214]">
            You&apos;re all caught up
          </p>
          <p className="mt-1 text-sm text-[#4e453e]">
            Booking confirmations, reschedules, and status updates appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((n, index) => {
            const href = notificationHref(n);
            const open = () => {
              if (!n.isRead) void markAsRead(n.id);
              if (href) router.push(href);
            };
            return (
              <div
                key={n.id}
                role={href ? "link" : undefined}
                tabIndex={href ? 0 : undefined}
                onClick={href ? open : undefined}
                onKeyDown={
                  href
                    ? (event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          open();
                        }
                      }
                    : undefined
                }
                style={{ animationDelay: `${Math.min(index, 8) * 50}ms` }}
                className={`landing-card-shadow animate-fade-up flex flex-col justify-between gap-4 rounded-3xl border p-5 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg sm:flex-row sm:items-center ${
                  href ? "cursor-pointer" : ""
                } ${
                  n.isRead
                    ? "border-[#eee7e4] bg-white"
                    : "border-[#dec1ac] bg-[#eadfd5]/50"
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {!n.isRead && (
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 rounded-full bg-[#322214]"
                      />
                    )}
                    <h2 className="text-sm font-semibold text-[#1e1b1a]">
                      {n.title}
                    </h2>
                    <span className="text-[11px] text-[#705a49]">
                      {new Date(n.createdAtUtc).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-sm text-[#4e453e]">{n.message}</p>
                  {href && (
                    <span className="text-[11px] font-semibold text-[#705a49]">
                      View details →
                    </span>
                  )}
                </div>

                {!n.isRead && (
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      void markAsRead(n.id);
                    }}
                    className="shrink-0 rounded-full bg-[#322214] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#4a3728] hover:shadow-lg"
                  >
                    Mark as read
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
