import type { AppointmentDto } from "@/types/api";

/** "24 hours", "1 hour", "2 days". */
export function formatNotice(hours: number): string {
  const [amount, unit] = hours >= 48 && hours % 24 === 0 ? [hours / 24, "day"] : [hours, "hour"];
  return `${amount} ${unit}${amount === 1 ? "" : "s"}`;
}

/** What customers may do about a booking, in one sentence. */
export function describeNotice(hours: number): string {
  return hours > 0
    ? `Free changes until ${formatNotice(hours)} before a confirmed appointment.`
    : "Free changes until a confirmed appointment starts.";
}

/**
 * Whether the customer can still cancel or move this appointment. The API decides in the
 * end; this only keeps the page from offering buttons that would be refused.
 */
export function customerCanChange(
  apt: Pick<AppointmentDto, "status" | "customerChangeDeadlineUtc">,
  nowMs: number
): boolean {
  if (apt.status === "Pending") return true;
  return apt.status === "Confirmed" && new Date(apt.customerChangeDeadlineUtc).getTime() > nowMs;
}
