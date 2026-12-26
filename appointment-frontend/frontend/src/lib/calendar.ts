import type { AppointmentDto } from "@/types/api";

/** 20260105T090000Z */
const stamp = (iso: string) =>
  new Date(iso).toISOString().replace(/[-:]|\.\d{3}/g, "");

const escapeText = (text: string) =>
  text.replace(/\\/g, "\\\\").replace(/([;,])/g, "\\$1").replace(/\r?\n/g, "\\n");

/** RFC 5545 limits lines to 75 octets; continuation lines start with a space. */
function fold(line: string): string {
  const encoder = new TextEncoder();
  const out: string[] = [];
  let current = "";
  for (const char of line) {
    if (encoder.encode(current + char).length > 74) {
      out.push(current);
      current = "";
    }
    current += char;
  }
  out.push(current);
  return out.join("\r\n ");
}

const titleOf = (apt: AppointmentDto) =>
  `${apt.serviceNameSnapshot} with ${apt.providerDisplayName}`;

export function buildIcs(apt: AppointmentDto): string {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Appointly//Appointments//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${apt.publicReference}@appointly`,
    `DTSTAMP:${stamp(apt.updatedAtUtc)}`,
    `DTSTART:${stamp(apt.startAtUtc)}`,
    `DTEND:${stamp(apt.endAtUtc)}`,
    `SUMMARY:${escapeText(titleOf(apt))}`,
    `DESCRIPTION:${escapeText(`Appointly booking ${apt.publicReference}`)}`,
    `STATUS:${apt.status === "Confirmed" ? "CONFIRMED" : "TENTATIVE"}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeText(titleOf(apt))}`,
    "TRIGGER:-PT1H",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .map(fold)
    .join("\r\n")
    .concat("\r\n");
}

export function downloadIcs(apt: AppointmentDto) {
  const url = URL.createObjectURL(
    new Blob([buildIcs(apt)], { type: "text/calendar;charset=utf-8" })
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `${apt.publicReference}.ics`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

export function googleCalendarUrl(apt: AppointmentDto): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: titleOf(apt),
    dates: `${stamp(apt.startAtUtc)}/${stamp(apt.endAtUtc)}`,
    details: `Appointly booking ${apt.publicReference}`,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
