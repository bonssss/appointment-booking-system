import { afterEach, describe, expect, it } from "vitest";
import { buildIcs } from "@/lib/calendar";
import { formatCountdown, formatPrice, parseDateKey, zonedToUtcIso } from "@/lib/format";
import { sizedImageUrl } from "@/lib/images";
import { postLoginPath } from "@/lib/navigation";
import { customerCanChange, describeNotice, formatNotice } from "@/lib/policy";
import type { AppointmentDto } from "@/types/api";

const appointment = {
  publicReference: "APT-1",
  serviceNameSnapshot: "Check-up; full, long",
  providerDisplayName: "Dr. Hanna",
  startAtUtc: "2026-01-05T14:00:00Z",
  endAtUtc: "2026-01-05T14:30:00Z",
  updatedAtUtc: "2026-01-01T00:00:00Z",
  customerChangeDeadlineUtc: "2026-01-04T14:00:00Z",
  status: "Confirmed",
} as AppointmentDto;

describe("changing an appointment", () => {
  const before = Date.parse("2026-01-04T13:59:00Z");
  const after = Date.parse("2026-01-04T14:01:00Z");

  it("closes for confirmed visits at the deadline", () => {
    expect(customerCanChange(appointment, before)).toBe(true);
    expect(customerCanChange(appointment, after)).toBe(false);
  });

  it("stays open for requests and is never offered for finished visits", () => {
    expect(customerCanChange({ ...appointment, status: "Pending" }, after)).toBe(true);
    expect(customerCanChange({ ...appointment, status: "Completed" }, before)).toBe(false);
  });

  it("describes the notice in words", () => {
    expect([1, 24, 48, 168].map(formatNotice)).toEqual(["1 hour", "24 hours", "2 days", "7 days"]);
    expect(describeNotice(0)).toContain("until a confirmed appointment starts");
  });
});

describe("dates and prices", () => {
  it("converts the provider's clock to UTC in summer and winter", () => {
    expect(zonedToUtcIso("2026-01-05T09:00", "America/New_York")).toBe("2026-01-05T14:00:00.000Z");
    expect(zonedToUtcIso("2026-07-06T09:00", "America/New_York")).toBe("2026-07-06T13:00:00.000Z");
    expect(zonedToUtcIso("2026-01-05T09:00", "Africa/Addis_Ababa")).toBe("2026-01-05T06:00:00.000Z");
  });

  it("keeps a calendar date on the same day", () => {
    expect(parseDateKey("2026-01-05").getDate()).toBe(5);
  });

  it("counts down in the largest useful unit", () => {
    const now = Date.parse("2026-01-05T12:00:00Z");
    expect(formatCountdown("2026-01-05T12:10:00Z", now)).toBe("in 10 min");
    expect(formatCountdown("2026-01-05T14:05:00Z", now)).toBe("in 2 hr 5 min");
    expect(formatCountdown("2026-01-07T12:00:00Z", now)).toBe("in 2 days");
    expect(formatCountdown("2026-01-05T11:00:00Z", now)).toBe("now");
  });

  it("shows whole prices without cents, and zero as free", () => {
    expect([40, 12.5, 0, null].map(formatPrice)).toEqual(["$40", "$12.50", "Free", "Free"]);
  });
});

describe("calendar file", () => {
  it("uses UTC times, escapes text and keeps lines short", () => {
    const ics = buildIcs({ ...appointment, providerDisplayName: "A very long name ".repeat(8) });
    expect(ics).toContain("DTSTART:20260105T140000Z\r\n");
    expect(ics).toContain("SUMMARY:Check-up\\; full\\, long with");
    for (const line of ics.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });
});

describe("where people go after signing in", () => {
  afterEach(() => window.history.replaceState(null, "", "/"));

  it.each([
    ["", "Customer", "/providers"],
    ["", "Admin", "/admin"],
    ["/providers/3?service=2", "Customer", "/providers/3?service=2"],
    ["https://evil.example/login", "Customer", "/providers"],
    ["//evil.example", "Customer", "/providers"],
    ["/\\evil.example", "Customer", "/providers"],
  ])("next=%s as %s goes to %s", (next, role, expected) => {
    window.history.replaceState(null, "", next ? `/login?next=${encodeURIComponent(next)}` : "/login");
    expect(postLoginPath(role)).toBe(expected);
  });
});

it("asks only Cloudinary for resized images", () => {
  expect(sizedImageUrl("https://res.cloudinary.com/x/image/upload/v1/a.jpg", 80, 60)).toContain("w_80,h_60");
  expect(sizedImageUrl("https://example.com/a.jpg", 80, 60)).toBe("https://example.com/a.jpg");
});
