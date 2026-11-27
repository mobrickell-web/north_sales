import { afterEach, describe, expect, it, vi } from "vitest";

import {
  cancelAppointment,
  formatScheduledAt,
  getAppointmentByToken,
  humanizeAppointmentType,
  rescheduleAppointment,
  type AppointmentRecord,
} from "./appointment-api";
import { errorEnvelope, jsonEnvelope, mockFetch } from "../test/helpers/fetch";

const appointment: AppointmentRecord = {
  id: "appointment-1",
  contactName: "Jane Doe",
  companyName: "Acme",
  email: "jane@acme.test",
  appointmentType: "DISCOVERY_CALL",
  durationMinutes: 45,
  scheduledAtUtc: "2026-12-01T15:00:00.000Z",
  prospectTimezone: "America/New_York",
  status: "PENDING",
  cancellationReason: null,
  rescheduleToken: "reschedule-token",
  cancelToken: "cancel-token",
};

describe("appointment-api", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // S-AP-01
  it("encodes tokens and sends reschedule/cancel payloads", async () => {
    const fetchMock = mockFetch(
      jsonEnvelope(appointment),
      jsonEnvelope({ ...appointment, status: "RESCHEDULED" }),
      jsonEnvelope({ ...appointment, status: "CANCELLED" }),
    );

    await expect(getAppointmentByToken("token/1")).resolves.toEqual(
      appointment,
    );
    await expect(
      rescheduleAppointment("token/1", {
        date: "2026-12-02",
        time: "10:30",
        timezone: "America/New_York",
      }),
    ).resolves.toMatchObject({ status: "RESCHEDULED" });
    await expect(
      cancelAppointment("token/1", { reason: "Conflict" }),
    ).resolves.toMatchObject({ status: "CANCELLED" });

    expect(
      fetchMock.mock.calls.map(([url, init]) => ({
        path: String(url).replace(/^.*(?=\/api\/v1)/, ""),
        method: init?.method,
        body:
          typeof init?.body === "string"
            ? (JSON.parse(init.body) as unknown)
            : undefined,
      })),
    ).toEqual([
      {
        path: "/api/v1/appointments/manage/token%2F1",
        method: undefined,
        body: undefined,
      },
      {
        path: "/api/v1/appointments/token%2F1/reschedule",
        method: "PATCH",
        body: {
          date: "2026-12-02",
          time: "10:30",
          timezone: "America/New_York",
        },
      },
      {
        path: "/api/v1/appointments/token%2F1/cancel",
        method: "DELETE",
        body: { reason: "Conflict" },
      },
    ]);
  });

  // S-AP-02
  it("surfaces joined error messages and never returns error data", async () => {
    const fetchMock = mockFetch(
      errorEnvelope("Invalid or expired link", 404),
      errorEnvelope(["Choose a future date", "Time is required"], 400),
    );

    await expect(getAppointmentByToken("bad/token")).rejects.toThrow(
      "Invalid or expired link",
    );
    await expect(
      rescheduleAppointment("bad/token", {
        date: "2020-01-01",
        time: "",
        timezone: "UTC",
      }),
    ).rejects.toThrow("Choose a future date, Time is required");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  // U-AP-01
  it("humanizes appointment types and uses an em dash for empty values", () => {
    expect(humanizeAppointmentType("DISCOVERY_CALL")).toBe("Discovery Call");
    expect(humanizeAppointmentType(" follow_up_meeting ")).toBe(
      "Follow Up Meeting",
    );
    expect(humanizeAppointmentType("")).toBe("—");
  });

  // U-AP-01
  it("formats valid schedule timestamps and returns invalid input unchanged", () => {
    expect(formatScheduledAt("2026-12-01T15:00:00.000Z")).toContain("2026");

    expect(formatScheduledAt("not-a-date")).toBe("not-a-date");
    expect(formatScheduledAt("")).toBe("");
  });
});
