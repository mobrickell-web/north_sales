import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { renderTest } from "@/test/helpers/render";

import { AddToCalendar } from "./add-to-calendar";

const links = {
  google: "https://calendar.google.com/calendar/render?action=TEMPLATE",
  outlook: "https://outlook.live.com/calendar/0/deeplink/compose",
  ics: "http://localhost:3001/api/v1/appointments/token/calendar.ics",
};

describe("AddToCalendar", () => {
  // C-AP-04
  it("opens safe links in a new tab and closes after a link click", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    renderTest(<AddToCalendar links={links} onOpenChange={onOpenChange} />);

    await user.click(screen.getByRole("button", { name: /Add to Calendar/i }));

    const items = screen.getAllByRole("menuitem");
    expect(items.map((item) => item.getAttribute("href"))).toEqual([
      links.google,
      links.outlook,
      links.ics,
    ]);
    for (const item of items) {
      expect(item).toHaveAttribute("target", "_blank");
      expect(item).toHaveAttribute("rel", "noopener noreferrer");
    }

    await user.click(items[0]);

    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  // C-AP-04
  it("closes on outside mousedown and on Escape", async () => {
    const user = userEvent.setup();
    renderTest(<AddToCalendar links={links} />);

    const trigger = screen.getByRole("button", { name: /Add to Calendar/i });
    await user.click(trigger);
    expect(screen.getByRole("menu")).toBeInTheDocument();

    await user.click(document.body);
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();

    await user.click(trigger);
    expect(screen.getByRole("menu")).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  });
});
