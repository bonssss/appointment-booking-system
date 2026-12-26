"use client";

import { useEffect, useState } from "react";
import { humanizeStatus } from "@/components/StatusBadge";
import { apiFetch } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { AppointmentDto } from "@/types/api";

/** Status history for one appointment, loaded when it is first opened. */
export function AppointmentTimeline({ appointmentId }: { appointmentId: number }) {
  const [detail, setDetail] = useState<AppointmentDto | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch<AppointmentDto>(`/api/v1/appointments/${appointmentId}`, { auth: true })
      .then((res) => active && setDetail(res))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [appointmentId]);

  if (failed) {
    return (
      <p role="alert" className="text-xs text-red-700">
        Could not load the activity for this appointment.
      </p>
    );
  }
  if (!detail) return <div className="skeleton h-16" aria-label="Loading activity" />;

  return (
    <div className="animate-fade-in space-y-4">
      {detail.customerNote && (
        <p className="rounded-2xl bg-subtle px-4 py-3 text-sm text-body">
          <span className="font-semibold text-heading">Note: </span>
          {detail.customerNote}
        </p>
      )}
      <ol className="space-y-4 border-l-2 border-line pl-5">
        {(detail.statusHistory ?? []).map((entry) => (
          <li key={entry.id} className="relative text-sm">
            <span
              aria-hidden="true"
              className="absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-surface bg-brand"
            />
            <p className="font-semibold text-ink">{humanizeStatus(entry.newStatus)}</p>
            <p className="text-xs text-faint">
              {formatDateTime(entry.changedAtUtc)}
              {entry.reason ? ` · ${entry.reason}` : ""}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}
