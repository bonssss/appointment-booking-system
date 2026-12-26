"use client";

import { parseDateKey } from "@/lib/format";

interface DateStripProps {
  days: { date: string; openSlots: number }[];
  selected: string;
  onSelect: (date: string) => void;
}

/** Horizontally scrolling days, each showing how many slots are still open. */
export function DateStrip({ days, selected, onSelect }: DateStripProps) {
  return (
    <div role="group" aria-label="Choose a date" className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 py-1">
      {days.map((day) => {
        const date = parseDateKey(day.date);
        const active = day.date === selected;
        const full = day.openSlots === 0;
        return (
          <button
            key={day.date}
            type="button"
            disabled={full}
            aria-pressed={active}
            aria-label={`${date.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}, ${
              full ? "no openings" : `${day.openSlots} open`
            }`}
            onClick={() => onSelect(day.date)}
            className={`flex min-w-[68px] shrink-0 flex-col items-center rounded-2xl border px-2 py-2.5 transition-all duration-200 ${
              active
                ? "border-primary bg-primary text-white shadow-md"
                : full
                  ? "cursor-not-allowed border-line bg-subtle text-faint opacity-60"
                  : "border-line bg-canvas text-heading hover:-translate-y-0.5 hover:border-brand"
            }`}
          >
            <span className="text-[11px] font-medium opacity-80">
              {date.toLocaleDateString(undefined, { weekday: "short" })}
            </span>
            <span className="text-lg font-semibold leading-tight">{date.getDate()}</span>
            <span className="text-[10px] font-medium opacity-80">
              {full ? "Full" : `${day.openSlots} open`}
            </span>
          </button>
        );
      })}
    </div>
  );
}
