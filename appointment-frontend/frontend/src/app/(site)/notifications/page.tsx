"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { notifyNotificationsChanged } from "@/components/NotificationBell";
import { apiFetch, ApiError } from "@/lib/api";
import { loginHref } from "@/lib/navigation";
import type { NotificationDto, PagedResponse } from "@/types/api";

/** Routes related notifications to the screen where the entity can be viewed. */
function notificationHref(notification: NotificationDto, role?: string): string | null {
  if (notification.relatedEntityId == null) return null;
  const type = notification.type.toLowerCase();
  if (
    type.includes("appointment") ||
    type.includes("booking") ||
    type.includes("review")
  ) {
    // Providers handle bookings in their workspace, customers on their own list.
    return role === "Provider" ? "/provider" : "/appointments";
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
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const userId = user?.id;
  const key = `${userId}-${unreadOnly}`;

  useEffect(() => {
    if (!userId) return;
    let active = true;
    apiFetch<PagedResponse<NotificationDto>>(
      `/api/v1/notifications?unreadOnly=${unreadOnly}&page=1&pageSize=50`,
      { auth: true }
    )
      .then((res) => active && setItems(res.items))
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError ? err.message : "Failed to load notifications."
        );
      })
      .finally(() => active && setLoadedKey(key));
    return () => {
      active = false;
    };
  }, [userId, unreadOnly, key]);

  const loading = authLoading || loadedKey !== key;

  const switchFilter = (next: boolean) => {
    setUnreadOnly(next);
    setError(null);
    setSuccess(null);
  };

  const markAsRead = async (id: number) => {
    try {
      const updated = await apiFetch<NotificationDto>(
        `/api/v1/notifications/${id}/read`,
        { method: "PATCH", auth: true }
      );
      setItems((prev) => prev.map((n) => (n.id === id ? updated : n)));
      notifyNotificationsChanged();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to update notification."
      );
    }
  };

  const markAllAsRead = async () => {
    if (markingAll) return;
    setMarkingAll(true);
    setError(null);
    setSuccess(null);
    try {
      await apiFetch<void>("/api/v1/notifications/read-all", {
        method: "POST",
        auth: true,
      });
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setSuccess("All notifications marked as read.");
      notifyNotificationsChanged();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to update notifications."
      );
    } finally {
      setMarkingAll(false);
    }
  };

  const unreadCount = items.filter((item) => !item.isRead).length;

  if (!authLoading && !user) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-line bg-surface p-10 text-center">
        <h1 className="text-xl font-semibold text-heading">
          Sign in to view notifications
        </h1>
        <Link
          href={loginHref("/notifications")}
          className="mt-5 inline-block rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-white"
        >
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="landing-card-shadow flex flex-col justify-between gap-4 rounded-3xl border border-line bg-surface p-7 sm:flex-row sm:items-center">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-accent">
            Activity Feed
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-heading">
            Notifications
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => switchFilter(false)}
            aria-pressed={!unreadOnly}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition hover:shadow-sm ${
              !unreadOnly
                ? "bg-primary text-white"
                : "bg-sunken text-body"
            }`}
          >
            All
          </button>
          <button
            type="button"
            onClick={() => switchFilter(true)}
            aria-pressed={unreadOnly}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition hover:shadow-sm ${
              unreadOnly
                ? "bg-primary text-white"
                : "bg-sunken text-body"
            }`}
          >
            Unread Only
          </button>
          <button
            type="button"
            onClick={() => void markAllAsRead()}
            disabled={unreadCount === 0 || markingAll}
            className="rounded-full border border-line-strong bg-surface px-4 py-1.5 text-xs font-semibold text-heading transition hover:bg-tint hover:shadow-sm disabled:opacity-40"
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
            <div key={n} className="h-24 animate-pulse rounded-3xl bg-surface" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl border border-line bg-surface p-10 text-center">
          <p className="text-base font-semibold text-heading">
            You&apos;re all caught up
          </p>
          <p className="mt-1 text-sm text-body">
            Booking confirmations, reschedules, and status updates appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((n, index) => {
            const href = notificationHref(n, user?.role);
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
                    ? "border-line bg-surface"
                    : "border-mint bg-tint/50"
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {!n.isRead && (
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 rounded-full bg-primary"
                      />
                    )}
                    <h2 className="text-sm font-semibold text-ink">
                      {n.title}
                    </h2>
                    <span className="text-[11px] text-accent">
                      {new Date(n.createdAtUtc).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-sm text-body">{n.message}</p>
                  {href && (
                    <span className="text-[11px] font-semibold text-accent">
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
                    className="shrink-0 rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-primary-hover hover:shadow-lg"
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
