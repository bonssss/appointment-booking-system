"use client";

import { Icon } from "@/components/Icon";
import { downloadIcs, googleCalendarUrl } from "@/lib/calendar";
import type { AppointmentDto } from "@/types/api";

const CLASS =
  "inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-canvas px-3.5 py-2 text-xs font-semibold text-heading transition hover:bg-tint";

export function AddToCalendar({ appointment }: { appointment: AppointmentDto }) {
  return (
    <>
      <a
        href={googleCalendarUrl(appointment)}
        target="_blank"
        rel="noopener noreferrer"
        className={CLASS}
      >
        <Icon name="calendar" className="h-3.5 w-3.5" />
        Google Calendar
      </a>
      <button
        type="button"
        onClick={() => downloadIcs(appointment)}
        title="Works with Apple Calendar, Outlook and others"
        className={CLASS}
      >
        <Icon name="download" className="h-3.5 w-3.5" />
        .ics file
      </button>
    </>
  );
}
