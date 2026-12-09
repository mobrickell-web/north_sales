import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { errorEnvelope, jsonEnvelope, mockFetch } from "@/test/helpers/fetch";
import { renderTest } from "@/test/helpers/render";

import { ScheduleAppointmentDialog } from "./schedule-dialoge";

function renderDialog() {
  return renderTest(<ScheduleAppointmentDialog open onOpenChange={vi.fn()} />);
}

async function fillValidForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Contact Name"), "Jane Doe");
  await user.type(screen.getByLabelText("Company Name"), "Acme");
  await user.type(screen.getByLabelText(/Business Email/), "jane@acme.test");
  await user.selectOptions(
    screen.getByLabelText("Appointment Type"),
    "Initial Consultation",
  );
  fireEvent.change(screen.getByLabelText("Date"), {
    target: { value: "2030-01-02" },
  });
  await user.selectOptions(screen.getByLabelText(/Available Time/), "10:00 AM");
  await user.selectOptions(
    screen.getByLabelText("Time Zone"),
    "Eastern Time (ET) — US East Coast",
  );
  await user.selectOptions(
    screen.getByLabelText("Meeting Duration"),
    "45 minutes",
  );
}

describe("ScheduleAppointmentDialog", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // C-AP-01
  it("blocks submission with field-level email and time errors", async () => {
    const fetchMock = mockFetch();
    const user = userEvent.setup();
    renderDialog();

    await fillValidForm(user);
    await user.clear(screen.getByLabelText(/Business Email/));
    await user.type(screen.getByLabelText(/Business Email/), "not-an-email");
    fireEvent.change(screen.getByLabelText(/Available Time/), {
      target: { value: "" },
    });
    fireEvent.submit(screen.getByRole("dialog").querySelector("form")!);

    expect(
      await screen.findByText("Please enter a valid email address."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Please select an available time."),
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  }, 15_000);

  // C-AP-01
  it("posts one normalized request and shows the success state", async () => {
    const fetchMock = mockFetch(jsonEnvelope({ id: "appointment-1" }));
    const user = userEvent.setup();
    renderDialog();

    await fillValidForm(user);
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Schedule Consultation",
      }),
    );

    expect(
      await screen.findByText("Meeting Request Received"),
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/\/api\/v1\/appointments$/);
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual({
      contactName: "Jane Doe",
      companyName: "Acme",
      email: "jane@acme.test",
      appointmentType: "Initial Consultation",
      date: "2030-01-02",
      time: "10:00 AM",
      timezone: "Eastern Time (ET) — US East Coast",
      duration: "45 minutes",
    });
  });

  // C-AP-01
  it("shows a joined server error and stays on the form", async () => {
    const fetchMock = mockFetch(
      errorEnvelope(["Slot unavailable", "Choose another time"], 400),
    );
    const user = userEvent.setup();
    renderDialog();

    await fillValidForm(user);
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Schedule Consultation",
      }),
    );

    expect(
      await screen.findByText("Slot unavailable, Choose another time"),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Meeting Request Received"),
    ).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
