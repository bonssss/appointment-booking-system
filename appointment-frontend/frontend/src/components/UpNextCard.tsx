"use client";

import { AddToCalendar } from "@/components/AddToCalendar";
import { StatusBadge } from "@/components/StatusBadge";
import { formatCountdown, formatDateTime } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import type { AppointmentDto } from "@/types/api";

/** Highlights the customer's soonest active appointment with a live countdown. */
export function UpNextCard({ appointments }: { appointments: AppointmentDto[] }) {
  const now = useNow();
  if (now === 0) return null;

  const next = appointments
    .filter((apt) => new Date(apt.endAtUtc).getTime() > now)
    .sort((a, b) => a.startAtUtc.localeCompare(b.startAtUtc))[0];
  if (!next) return null;

  const inProgress = new Date(next.startAtUtc).getTime() <= now;
  return (
    <section
      aria-label="Next appointment"
      className="landing-card-shadow relative overflow-hidden rounded-3xl bg-panel p-7 text-white"
    >
      <div
        aria-hidden="true"
        className="animate-glow pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-radial from-on-panel-soft/30 to-transparent blur-2xl"
      />
      <div className="relative flex flex-col justify-between gap-5 md:flex-row md:items-end">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-on-panel-soft">
            Up next
          </p>
          <p className="mt-1.5 text-3xl font-semibold tracking-tight sm:text-4xl">
            {inProgress ? "Happening now" : formatCountdown(next.startAtUtc, now)}
          </p>
          <p className="mt-2 text-sm text-on-panel">
            {next.serviceNameSnapshot} with {next.providerDisplayName}
          </p>
          <p className="text-sm text-on-panel-soft">{formatDateTime(next.startAtUtc)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={next.status} />
          <AddToCalendar appointment={next} />
        </div>
      </div>
    </section>
  );
}
