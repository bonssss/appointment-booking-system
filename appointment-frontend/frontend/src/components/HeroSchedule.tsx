"use client";

import { useNow } from "@/lib/hooks";

const ITEMS = [
  { time: "09:00", title: "Strategy Consult · 30 min", client: "Hanna Bekele" },
  { time: "10:15", title: "Dental Checkup · 45 min", client: "Daniel Brooks" },
  { time: "11:30", title: "Physio Assessment · 60 min", client: "Sofia Patel" },
  { time: "14:00", title: "Design Review · 30 min", client: "Liam Carter", isNew: true },
];

/** Illustrative day view for the landing page, dated to the visitor's today. */
export function HeroSchedule() {
  // 0 on the server and first render: the layout holds, the text fills in.
  const now = useNow();
  const today = now ? new Date(now) : null;
  const days = Array.from({ length: 7 }, (_, i) => {
    if (!today) return null;
    const day = new Date(today);
    day.setDate(today.getDate() + i - 3);
    return day;
  });
  const clock = today?.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) ?? "";

  return (
    <div className="landing-card-shadow rounded-3xl border border-line bg-surface p-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-accent">
          <span className="animate-soft-pulse h-2 w-2 rounded-full bg-brand" />
          Today
          {today && ` · ${today.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`}
        </div>
        <span className="min-h-6 min-w-14 rounded-full bg-sunken px-2.5 py-1 text-center text-xs font-semibold text-heading">
          {clock}
        </span>
      </div>

      <div className="mt-5 grid grid-cols-7 gap-1.5 text-center">
        {days.map((day, i) => (
          <div
            key={i}
            className={`flex min-h-[54px] flex-col items-center rounded-2xl py-2 ${
              i === 3 ? "bg-primary text-white shadow-md" : "bg-subtle text-body"
            }`}
          >
            <span className="text-[10px] font-medium opacity-75">
              {day?.toLocaleDateString(undefined, { weekday: "short" })}
            </span>
            <span className="mt-0.5 text-sm font-semibold">{day?.getDate()}</span>
          </div>
        ))}
      </div>

      <div className="stagger mt-5 space-y-2.5">
        {ITEMS.map((item) => (
          <div
            key={item.time}
            className={`flex items-center justify-between gap-3 rounded-2xl px-4 py-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
              item.isNew ? "bg-tint ring-1 ring-mint" : "border border-line bg-canvas hover:border-line-strong"
            }`}
          >
            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold text-accent">{item.time}</span>
              <div>
                <p className="text-sm font-semibold text-ink">{item.title}</p>
                <p className="text-xs text-body">{item.client}</p>
              </div>
            </div>
            <span
              className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                item.isNew ? "bg-primary text-white" : "bg-tint text-heading"
              }`}
            >
              {item.isNew ? "NEW" : "✓ Confirmed"}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
