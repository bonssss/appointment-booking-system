const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  trailingZeroDisplay: "stripIfInteger",
});

export function formatPrice(price?: number | null): string {
  return price ? money.format(price) : "Free";
}

/** "HH:mm" from a slot's provider-local wall-clock value. */
export function formatSlotTime(startLocal: string): string {
  return new Date(startLocal).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Full date and time of an instant, optionally in a specific zone. */
export function formatDateTime(iso: string, timeZone?: string): string {
  const options: Intl.DateTimeFormatOptions = {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone,
  };
  const date = new Date(iso);
  if (date.getFullYear() !== new Date().getFullYear()) options.year = "numeric";
  try {
    return date.toLocaleString(undefined, options);
  } catch {
    // Unknown zone id: fall back to the viewer's own zone.
    return date.toLocaleString(undefined, { ...options, timeZone: undefined });
  }
}

/** Parse a yyyy-mm-dd calendar date as local noon, avoiding UTC day shifts. */
export function parseDateKey(key: string): Date {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
}

/** "in 2 days", "in 3 hr", "in 12 min", "now". */
export function formatCountdown(targetIso: string, nowMs: number): string {
  const minutes = Math.round((new Date(targetIso).getTime() - nowMs) / 60_000);
  if (minutes <= 0) return "now";
  if (minutes < 60) return `in ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `in ${hours} hr ${minutes % 60} min`;
  const days = Math.floor(hours / 24);
  return `in ${days} day${days === 1 ? "" : "s"}${hours % 24 ? ` ${hours % 24} hr` : ""}`;
}

/**
 * Convert a datetime-local value ("2026-01-05T09:00") that describes wall-clock
 * time in `timeZone` to a UTC ISO string.
 */
export function zonedToUtcIso(local: string, timeZone: string): string {
  const wall = Date.parse(`${local.length === 16 ? `${local}:00` : local}Z`);
  const offsetAt = (instant: number) => {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).formatToParts(instant);
    const get = (type: string) =>
      Number(parts.find((part) => part.type === type)?.value);
    return (
      Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second")) - instant
    );
  };
  // Second pass corrects the offset when the first guess crosses a DST change.
  const guess = wall - offsetAt(wall);
  return new Date(wall - offsetAt(guess)).toISOString();
}
