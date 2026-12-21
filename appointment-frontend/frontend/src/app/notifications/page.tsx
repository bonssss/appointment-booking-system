"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { apiFetch, ApiError } from "@/lib/api";
import type { NotificationDto, PagedResponse } from "@/types/api";

export default function NotificationsPage() {
  const { user, isLoading: authLoading } = useAuth();
  const [items, setItems] = useState<NotificationDto[]>([]);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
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
    <div className="space-y-6 animate-fade-up">
      <div className="landing-card-shadow flex flex-col justify-between gap-4 rounded-3xl border border-[#eee7e4] bg-white p-7 sm:flex-row sm:items-center">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#705a49]">
            Activity Feed
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-[#322214]">
            Notifications
          </h1>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setUnreadOnly(false)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold ${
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
            className={`rounded-full px-4 py-1.5 text-xs font-semibold ${
              unreadOnly
                ? "bg-[#322214] text-white"
                : "bg-[#f3ecea] text-[#4e453e]"
            }`}
          >
            Unread Only
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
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
          {items.map((n) => (
            <div
              key={n.id}
              className={`landing-card-shadow flex flex-col justify-between gap-4 rounded-3xl border p-5 sm:flex-row sm:items-center ${
                n.isRead
                  ? "border-[#eee7e4] bg-white"
                  : "border-[#dec1ac] bg-[#eadfd5]/50"
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  {!n.isRead && (
                    <span className="h-2 w-2 rounded-full bg-[#322214]" />
                  )}
                  <h2 className="text-sm font-semibold text-[#1e1b1a]">
                    {n.title}
                  </h2>
                  <span className="text-[11px] text-[#705a49]">
                    {new Date(n.createdAtUtc).toLocaleString()}
                  </span>
                </div>
                <p className="text-sm text-[#4e453e]">{n.message}</p>
              </div>

              {!n.isRead && (
                <button
                  type="button"
                  onClick={() => markAsRead(n.id)}
                  className="shrink-0 rounded-full bg-[#322214] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#4a3728]"
                >
                  Mark as read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
