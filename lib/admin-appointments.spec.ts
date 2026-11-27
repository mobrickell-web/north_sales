import { afterEach, describe, expect, it, vi } from "vitest";

import {
  acceptAdminAppointment,
  getAdminAppointment,
  listAdminAppointments,
  rejectAdminAppointment,
  updateAdminAppointmentStatus,
} from "./admin-appointments";
import { errorEnvelope, jsonEnvelope, mockFetch } from "../test/helpers/fetch";

const appointment = {
  id: "appointment-1",
  contactName: "Jane Doe",
  companyName: "Acme",
  email: "jane@acme.test",
  phone: null,
  notes: null,
  appointmentType: "DISCOVERY_CALL",
  durationMinutes: 45,
  scheduledAtUtc: "2026-12-01T15:00:00.000Z",
  prospectTimezone: "America/New_York",
  status: "CONFIRMED",
  rescheduleToken: "reschedule-token",
  cancelToken: "cancel-token",
  cancellationReason: null,
  reminder24hSent: false,
  reminder24hSentAt: null,
  reminder1hSent: false,
  reminder1hSentAt: null,
  createdAt: "2026-11-01T00:00:00.000Z",
  updatedAt: "2026-11-01T00:00:00.000Z",
  emailDelivery: null,
};

describe("admin-appointments API client", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // S-AP-03
  it("builds tab, search, date and pagination query params", async () => {
    const fetchMock = mockFetch(
      jsonEnvelope({ items: [appointment], total: 1, skip: 10, take: 25 }),
    );

    await expect(
      listAdminAppointments({
        status: "upcoming",
        search: "Acme Corp",
        from: "2026-11-01",
        to: "2026-11-30",
        skip: 10,
        take: 25,
      }),
    ).resolves.toMatchObject({ total: 1 });

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        "/api/v1/admin/appointments?status=upcoming&search=Acme+Corp&from=2026-11-01&to=2026-11-30&skip=10&take=25",
      ),
      expect.objectContaining({ credentials: "include" }),
    );
  });

  // S-AP-03
  it("fetches details and sends status, accept and reject actions", async () => {
    const fetchMock = mockFetch(
      jsonEnvelope({ ...appointment, history: [], emailDeliveries: [] }),
      jsonEnvelope({ ...appointment, status: "COMPLETED" }),
      jsonEnvelope({ ...appointment, status: "CANCELLED" }),
      jsonEnvelope({ ...appointment, status: "CONFIRMED" }),
      jsonEnvelope({ ...appointment, status: "CANCELLED" }),
    );

    await getAdminAppointment("appointment/1");
    await updateAdminAppointmentStatus("appointment/1", "COMPLETED");
    await updateAdminAppointmentStatus(
      "appointment/1",
      "CANCELLED",
      "  No show  ",
    );
    await acceptAdminAppointment("appointment/1");
    await rejectAdminAppointment("appointment/1", "  Duplicate  ");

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
        path: "/api/v1/admin/appointments/appointment%2F1",
        method: undefined,
        body: undefined,
      },
      {
        path: "/api/v1/admin/appointments/appointment%2F1/status",
        method: "PATCH",
        body: { status: "COMPLETED" },
      },
      {
        path: "/api/v1/admin/appointments/appointment%2F1/status",
        method: "PATCH",
        body: { status: "CANCELLED", reason: "No show" },
      },
      {
        path: "/api/v1/admin/appointments/appointment%2F1/accept",
        method: "POST",
        body: undefined,
      },
      {
        path: "/api/v1/admin/appointments/appointment%2F1/reject",
        method: "POST",
        body: { reason: "Duplicate" },
      },
    ]);
  });

  // S-AP-02
  it("joins admin error messages into one visible failure", async () => {
    mockFetch(errorEnvelope(["Not an admin", "Cookie expired"], 403));

    await expect(listAdminAppointments({ status: "pending" })).rejects.toThrow(
      "Not an admin, Cookie expired",
    );
  });
});
