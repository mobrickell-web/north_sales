import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { PublicOpportunitiesSection } from "./public-opportunities-section";
import { PublicScheduleSection } from "./public-schedule-section";
import { siteConfig } from "@/config/site";

vi.mock("@/components/schedule/schedule-provider", () => ({
  useScheduleAppointment: () => ({ openSchedule: vi.fn() }),
}));
vi.mock("@/components/legal/public-policy-dialog", () => ({
  usePublicPolicyDialog: () => ({ openPolicy: vi.fn() }),
}));

it("opens each review form in its own section and keeps drafts independent", () => {
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  const originalScroll = Object.getOwnPropertyDescriptor(
    Element.prototype,
    "scrollIntoView",
  );
  Object.defineProperty(Element.prototype, "scrollIntoView", {
    configurable: true,
    value: vi.fn(),
  });
  try {
    render(
      <>
        <PublicOpportunitiesSection sectionNumber={3} />
        <PublicScheduleSection sectionNumber={8} />
      </>,
    );
    const { opportunities, schedule } = siteConfig.publicCover;
    const challenges = within(
      screen.getByRole("region", { name: opportunities.heading }),
    );
    const appointments = within(
      screen.getByRole("region", { name: schedule.heading }),
    );
    fireEvent.click(
      challenges.getByRole("button", { name: opportunities.buttonLabel }),
    );
    const name = challenges.getByLabelText(/full name/i);
    fireEvent.change(name, { target: { value: "Alex" } });
    expect(appointments.queryByText(schedule.submitLabel)).toBeNull();
    fireEvent.click(appointments.getByText(schedule.option2.buttonLabel));
    expect(appointments.getByLabelText(/full name/i)).toHaveValue("");
    fireEvent.click(challenges.getByText(/← Back/));
    expect(challenges.queryByText(schedule.submitLabel)).toBeNull();
    expect(appointments.getByText(schedule.submitLabel)).toBeVisible();
  } finally {
    if (originalScroll)
      Object.defineProperty(
        Element.prototype,
        "scrollIntoView",
        originalScroll,
      );
    else Reflect.deleteProperty(Element.prototype, "scrollIntoView");
    vi.unstubAllGlobals();
  }
});
