"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import { apiFetch } from "@/lib/api";
import type { NotificationDto, PagedResponse } from "@/types/api";

const CHANGED_EVENT = "appointly:notifications";
const POLL_MS = 60_000;

/** Tell every mounted bell that the unread count may have changed. */
export function notifyNotificationsChanged() {
  window.dispatchEvent(new Event(CHANGED_EVENT));
}

/** Bell with a live unread badge. Render only for signed-in users. */
export function NotificationBell() {
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      if (document.hidden) return;
      apiFetch<PagedResponse<NotificationDto>>(
        "/api/v1/notifications?unreadOnly=true&page=1&pageSize=1",
        { auth: true }
      )
        .then((res) => active && setUnread(res.totalCount))
        .catch(() => {
          // The badge is supplementary; keep the last known count.
        });
    };

    refresh();
    const id = setInterval(refresh, POLL_MS);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener(CHANGED_EVENT, refresh);
    return () => {
      active = false;
      clearInterval(id);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener(CHANGED_EVENT, refresh);
    };
  }, []);

  return (
    <Link
      href="/notifications"
      title="Notifications"
      aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
      className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-body transition hover:bg-sunken hover:text-heading"
    >
      <Icon name="bell" className="h-[18px] w-[18px]" />
      {unread > 0 && (
        <span
          key={unread}
          className="animate-pop absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold leading-none text-white"
        >
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </Link>
  );
}
