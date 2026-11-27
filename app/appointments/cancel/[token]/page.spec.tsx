import type { ReactNode } from "react";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AppointmentRecord } from "@/lib/appointment-api";
import { renderTest } from "@/test/helpers/render";

import CancelAppointmentPage from "./page";

const mocks = vi.hoisted(() => ({
  token: "cancel-token",
  getAppointmentByToken: vi.fn(),
  cancelAppointment: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useParams: () => ({ token: mocks.token }),
}));

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock("next/image", () => ({
  default: ({ alt }: { alt: string }) => <span>{alt}</span>,
}));

vi.mock("@/lib/appointment-api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/appointment-api")>();
  return {
    ...actual,
    getAppointmentByToken: mocks.getAppointmentByToken,
    cancelAppointment: mocks.cancelAppointment,
  };
});

const appointment: AppointmentRecord = {
  id: "appointment-1",
  contactName: "Jane Doe",
  companyName: "Acme",
  email: "jane@acme.test",
  appointmentType: "DISCOVERY_CALL",
  durationMinutes: 45,
  scheduledAtUtc: "2030-01-01T15:00:00.000Z",
  prospectTimezone: "Eastern Time (ET) — US East Coast",
  status: "PENDING",
  cancellationReason: null,
  rescheduleToken: "reschedule-token",
  cancelToken: mocks.token,
};

describe("CancelAppointmentPage", () => {
  beforeEach(() => {
    mocks.getAppointmentByToken.mockResolvedValue(appointment);
    mocks.cancelAppointment.mockResolvedValue({
      ...appointment,
      status: "CANCELLED",
    });
  });

  // C-AP-03
  it("sends the trimmed reason and shows a success screen without calendar links", async () => {
    const user = userEvent.setup();
    renderTest(<CancelAppointmentPage />);

    expect(await screen.findByText("Acme")).toBeInTheDocument();
    await user.type(
      screen.getByLabelText("Reason for cancelling (optional)"),
      "  Schedule conflict  ",
    );
    await user.click(
      screen.getByRole("button", { name: "Confirm cancellation" }),
    );

    expect(mocks.cancelAppointment).toHaveBeenCalledWith(mocks.token, {
      reason: "Schedule conflict",
    });
    expect(
      await screen.findByText("Appointment cancelled"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Add to Calendar/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });

  // C-AP-03
  it("surfaces a server failure and keeps the cancellation form", async () => {
    mocks.cancelAppointment.mockRejectedValueOnce(
      new Error("This link is no longer valid"),
    );
    const user = userEvent.setup();
    renderTest(<CancelAppointmentPage />);

    expect(await screen.findByText("Acme")).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Confirm cancellation" }),
    );

    expect(
      await screen.findByText("This link is no longer valid"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Appointment cancelled")).not.toBeInTheDocument();
  });
});
