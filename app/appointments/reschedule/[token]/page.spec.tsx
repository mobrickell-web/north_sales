import type { ReactNode } from "react";
import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AppointmentRecord } from "@/lib/appointment-api";
import { renderTest } from "@/test/helpers/render";

import RescheduleAppointmentPage from "./page";

const mocks = vi.hoisted(() => ({
  token: "reschedule-token",
  getAppointmentByToken: vi.fn(),
  rescheduleAppointment: vi.fn(),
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
    rescheduleAppointment: mocks.rescheduleAppointment,
  };
});

const appointment: AppointmentRecord = {
  id: "appointment-1",
  contactName: "Jane Doe",
  companyName: "Acme",
  email: "jane@acme.test",
  appointmentType: "DISCOVERY_CALL",
  durationMinutes: 60,
  scheduledAtUtc: "2030-01-01T15:00:00.000Z",
  prospectTimezone: "Eastern Time (ET) — US East Coast",
  status: "PENDING",
  cancellationReason: null,
  rescheduleToken: mocks.token,
  cancelToken: "cancel-token",
};

describe("RescheduleAppointmentPage", () => {
  beforeEach(() => {
    mocks.getAppointmentByToken.mockResolvedValue(appointment);
    mocks.rescheduleAppointment.mockResolvedValue({
      ...appointment,
      scheduledAtUtc: "2030-02-05T15:00:00.000Z",
      status: "RESCHEDULED",
    });
  });

  // C-AP-02
  it("shows current details, patches the new slot, and offers updated calendar links", async () => {
    const user = userEvent.setup();
    renderTest(<RescheduleAppointmentPage />);

    expect(await screen.findByText("Acme")).toBeInTheDocument();
    expect(screen.getByText("Current Date & Time")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("New Date"), {
      target: { value: "2030-02-05" },
    });
    await user.selectOptions(screen.getByLabelText("New Time"), "10:00 AM");
    await user.click(screen.getByRole("button", { name: "Confirm new time" }));

    expect(mocks.rescheduleAppointment).toHaveBeenCalledWith(mocks.token, {
      date: "2030-02-05",
      time: "10:00 AM",
      timezone: "Eastern Time (ET) — US East Coast",
    });

    expect(
      await screen.findByText("Appointment rescheduled"),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Add to Calendar/i }));
    expect(
      screen.getByRole("menuitem", { name: /Google Calendar/ }),
    ).toHaveAttribute("href", expect.stringContaining("20300205T150000Z"));
  });

  // C-AP-02
  it("surfaces an invalid-token load error without showing the form", async () => {
    mocks.getAppointmentByToken.mockRejectedValueOnce(
      new Error("Invalid or expired link"),
    );
    renderTest(<RescheduleAppointmentPage />);

    expect(
      await screen.findByText("Invalid or expired link"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Confirm new time" }),
    ).not.toBeInTheDocument();
  });
});
