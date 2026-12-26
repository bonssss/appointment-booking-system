import { Icon } from "@/components/Icon";

/* Small looping scenes, one per feature. Motion lives in motion.css. */

/** A second booking tries a taken time, bounces off and lands on a free one. */
export function ConflictArt() {
  return (
    <div className="relative h-full text-xs font-semibold">
      {["10:00", "10:45", "11:30"].map((time, i) => (
        <div key={time} className="absolute inset-x-0 flex items-center gap-3 border-t border-line-strong/50 pt-1.5 text-faint" style={{ top: `${i * 33.33}%` }}>
          {time}
        </div>
      ))}
      <div className="absolute left-14 top-[4%] flex h-[25%] w-[42%] items-center rounded-xl bg-primary px-3 text-white">Booked</div>
      <div className="art-bounce absolute left-14 top-[37.5%] flex h-[25%] w-[42%] items-center rounded-xl bg-mint px-3 text-panel">
        New request
      </div>
    </div>
  );
}

/** Three cities, one moment. */
export function ClocksArt() {
  const clocks = [
    { city: "Addis Ababa", hour: 17 },
    { city: "London", hour: 14 },
    { city: "New York", hour: 9 },
  ];
  return (
    <div className="flex h-full items-center justify-around gap-2">
      {clocks.map(({ city, hour }) => (
        <div key={city} className="text-center">
          <svg viewBox="0 0 64 64" className="mx-auto h-16 w-16 sm:h-20 sm:w-20" fill="none" strokeLinecap="round">
            <circle cx="32" cy="32" r="29" className="fill-surface stroke-line-strong" strokeWidth="2" />
            {[0, 90, 180, 270].map((a) => (
              <line key={a} x1="32" y1="8" x2="32" y2="11" className="stroke-faint" strokeWidth="2" transform={`rotate(${a} 32 32)`} />
            ))}
            <g transform={`rotate(${(hour % 12) * 30} 32 32)`}>
              <line x1="32" y1="32" x2="32" y2="19" className="art-hour stroke-heading" strokeWidth="3.4" />
            </g>
            <line x1="32" y1="32" x2="32" y2="13" className="art-minute stroke-brand" strokeWidth="2.4" />
            <circle cx="32" cy="32" r="2.4" className="fill-heading" />
          </svg>
          <p className="mt-2 text-[11px] font-semibold text-body">{city}</p>
        </div>
      ))}
    </div>
  );
}

export function BellArt() {
  return (
    <div className="relative flex h-full items-center justify-center">
      <span className="art-ripple absolute h-16 w-16 rounded-full border-2 border-brand" />
      <span className="art-ripple absolute h-16 w-16 rounded-full border-2 border-brand" style={{ animationDelay: "0.35s" }} />
      <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-primary text-white">
        <Icon name="bell" className="art-bell h-7 w-7" />
      </span>
    </div>
  );
}

/** Weekly hours light up day by day, around two blocked days. */
export function WeekArt() {
  return (
    <div className="grid h-full grid-cols-7 gap-1.5">
      {Array.from({ length: 28 }, (_, i) => {
        const column = i % 7;
        const blocked = column === 5 || i === 9;
        return (
          <span
            key={i}
            className={`rounded-md ${blocked ? "bg-line" : "art-cell bg-brand"}`}
            style={blocked ? undefined : { animationDelay: `${column * 0.14 + Math.floor(i / 7) * 0.09}s` }}
          />
        );
      })}
    </div>
  );
}

export function StarsArt() {
  return (
    <div className="flex h-full items-center justify-center gap-2">
      {[0, 1, 2, 3, 4].map((i) => (
        <span key={i} className="relative text-4xl leading-none text-line-strong">
          ★
          <span className="art-star absolute inset-0 text-amber-500" style={{ animationDelay: `${i * 0.16}s` }}>★</span>
        </span>
      ))}
    </div>
  );
}
