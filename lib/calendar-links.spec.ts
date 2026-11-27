import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ACTION_LABELS,
  ACTION_TONE,
  STATUS_TONE,
  buildAppointmentQuery,
  formatInTimezone,
  humanizeEnum,
} from "./admin-appointments";
import {
  CALENDAR_CONTACT,
  CALENDAR_ORG,
  buildCalendarLinks,
  ianaForTimezone,
  type CalendarEventInput,
} from "./calendar-links";

const appointment: CalendarEventInput = {
  appointmentType: "initial_consultation",
  contactName: "Test Person",
  companyName: "Acme Test",
  scheduledAtUtc: "2026-12-20T15:00:00.000Z",
  durationMinutes: 45,
  prospectTimezone: "Eastern Time (ET) — US East Coast",
  rescheduleToken: "abc/123 ?",
};

describe("calendar links", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  // U-CL-01
  it("maps timezone labels to IANA zones with a UTC fallback", () => {
    expect(ianaForTimezone("Eastern Time (ET) — US East Coast")).toBe(
      "America/New_York",
    );
    expect(
      ianaForTimezone("Mountain Time (MT) — Arizona (no daylight saving)"),
    ).toBe("America/Phoenix");
    expect(ianaForTimezone("Pacific Time (PT) — US West Coast")).toBe(
      "America/Los_Angeles",
    );
    expect(ianaForTimezone("Mars/Phobos")).toBe("UTC");
    expect(ianaForTimezone(null)).toBe("UTC");
  });

  // U-CL-02
  it("builds matching Google, Outlook and ICS links", () => {
    const rescheduleUrl = "https://example.test/reschedule?token=abc";
    const links = buildCalendarLinks(appointment, rescheduleUrl);
    const google = new URL(links.google);
    const outlook = new URL(links.outlook);
    const summary = `Initial Consultation with ${CALENDAR_ORG}`;

    expect(google.origin + google.pathname).toBe(
      "https://calendar.google.com/calendar/render",
    );
    expect(google.searchParams.get("action")).toBe("TEMPLATE");
    expect(google.searchParams.get("text")).toBe(summary);
    expect(google.searchParams.get("dates")).toBe(
      "20261220T150000Z/20261220T154500Z",
    );
    expect(google.searchParams.get("ctz")).toBe("America/New_York");
    expect(google.searchParams.get("location")).toBe(
      `Contact: ${CALENDAR_CONTACT}`,
    );
    expect(google.searchParams.get("details")).toContain(
      `When: Dec 20, 2026, 10:00 AM (Eastern Time (ET) — US East Coast)`,
    );
    expect(google.searchParams.get("details")).toContain(
      "Contact: Test Person",
    );
    expect(google.searchParams.get("details")).toContain(rescheduleUrl);

    expect(outlook.origin + outlook.pathname).toBe(
      "https://outlook.live.com/calendar/0/deeplink/compose",
    );
    expect(outlook.searchParams.get("subject")).toBe(summary);
    expect(outlook.searchParams.get("startdt")).toBe(
      "2026-12-20T15:00:00.000Z",
    );
    expect(outlook.searchParams.get("enddt")).toBe("2026-12-20T15:45:00.000Z");
    expect(outlook.searchParams.get("body")).toBe(
      google.searchParams.get("details"),
    );

    expect(links.ics).toContain(
      `/api/v1/appointments/${encodeURIComponent(appointment.rescheduleToken)}/calendar.ics`,
    );
    expect(links.ics).not.toContain("//api/v1/appointments");
  });

  // U-CL-03
  it("handles a trailing API slash, missing timezone and default duration", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api.test/");
    vi.resetModules();
    const { buildCalendarLinks: buildFreshCalendarLinks } =
      await import("./calendar-links");

    const links = buildFreshCalendarLinks({
      ...appointment,
      durationMinutes: null,
      prospectTimezone: null,
    });
    const google = new URL(links.google);

    expect(google.searchParams.get("dates")).toBe(
      "20261220T150000Z/20261220T153000Z",
    );
    expect(google.searchParams.get("ctz")).toBe("UTC");
    expect(google.searchParams.get("details")).toContain("(UTC)");
    expect(links.ics.startsWith("http://api.test/api/v1/appointments/")).toBe(
      true,
    );
    expect(links.ics).not.toContain("//api/v1/appointments");
  });

  // U-CL-04
  it("builds admin appointment queries with an inclusive end date", () => {
    expect(
      buildAppointmentQuery({
        status: "upcoming",
        search: "acme",
        from: "2026-12-01",
        to: "2026-12-20",
        skip: 0,
        take: 20,
      }),
    ).toEqual({
      status: "upcoming",
      search: "acme",
      from: "2026-12-01",
      to: "2026-12-21",
      skip: 0,
      take: 20,
    });
    expect(buildAppointmentQuery({ status: "pending" })).toEqual({
      status: "pending",
      to: undefined,
    });
  });

  // U-CL-04
  it("formats times and normalizes admin appointment labels", () => {
    const formatted = formatInTimezone(
      "2026-12-20T15:00:00.000Z",
      "Pacific Time (PT) — US West Coast",
    );

    expect(formatted).toContain("Dec 20, 2026");
    expect(formatted).toContain("PST");
    expect(formatInTimezone("not-a-date", "UTC")).toBe("not-a-date");
    expect(humanizeEnum("NO_SHOW")).toBe("No Show");
    expect(humanizeEnum("CONFIRMATION_EMAIL_SENT")).toBe(
      "Confirmation Email Sent",
    );
    expect(STATUS_TONE.CONFIRMED).toContain("text-[#1f6b33]");
    expect(ACTION_TONE.CANCELLED_BY_PROSPECT).toContain("text-[#8f2d2d]");
    expect(ACTION_LABELS.REMINDER_24H_SENT).toBe("24h reminder sent");
  });
});
