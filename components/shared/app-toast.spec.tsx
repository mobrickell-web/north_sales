import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  pathname: "/login",
}));

vi.mock("next/navigation", () => ({
  usePathname: () => mocks.pathname,
}));

import { AdminApiError } from "@/lib/auth-api";
import {
  dismissToast,
  getToasts,
  subscribeToasts,
  toast,
  toastAuthFailure,
} from "@/lib/toast";
import { renderTest } from "@/test/helpers/render";

import { AppToaster } from "./app-toast";

function clearToasts() {
  for (const item of getToasts()) dismissToast(item.id);
}

describe("toast store and AppToaster", () => {
  beforeEach(() => {
    mocks.pathname = "/login";
    window.sessionStorage.clear();
    clearToasts();
  });

  afterEach(() => {
    window.sessionStorage.clear();
    clearToasts();
  });

  // U-UI-01
  it("notifies subscribers on push and dismiss", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeToasts(listener);

    const id = toast.success("Saved", "Done");

    expect(listener).toHaveBeenCalledTimes(1);
    expect(getToasts().map((item) => item.id)).toContain(id);

    dismissToast(id);

    expect(listener).toHaveBeenCalledTimes(2);
    expect(getToasts()).toHaveLength(0);

    unsubscribe();
    toast.info("Later");
    expect(listener).toHaveBeenCalledTimes(2);
  });

  // U-UI-01
  it("flushes a queued toast after navigation", () => {
    toast.afterRedirect("Profile ready", "Welcome");
    expect(getToasts()).toHaveLength(0);

    mocks.pathname = "/dashboard";
    renderTest(<AppToaster />);

    expect(screen.getByRole("status")).toHaveTextContent("Welcome");
    expect(screen.getByRole("status")).toHaveTextContent("Profile ready");
    expect(window.sessionStorage.getItem("north:pending-toast")).toBeNull();
  });

  // U-UI-01
  it("renders a success toast and dismisses it on click", async () => {
    const user = userEvent.setup();
    renderTest(<AppToaster />);

    act(() => {
      toast.success("Changes saved", "Saved");
    });

    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent("Saved");
    expect(status).toHaveTextContent("Changes saved");

    await user.click(
      screen.getByRole("button", { name: "Dismiss notification" }),
    );

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  // U-UI-01
  it("renders auth denials as an error alert", () => {
    renderTest(<AppToaster />);

    act(() => {
      toastAuthFailure(new AdminApiError(403, "No approved client access"));
    });

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Access denied");
    expect(alert).toHaveTextContent("No approved client access");
  });

  // U-UI-01
  it("auto-dismisses a toast after 4200ms", () => {
    vi.useFakeTimers();
    try {
      renderTest(<AppToaster />);

      act(() => {
        toast.info("Temporary notice");
      });
      expect(screen.getByRole("status")).toBeInTheDocument();

      act(() => vi.advanceTimersByTime(4_199));
      expect(screen.getByRole("status")).toBeInTheDocument();

      act(() => vi.advanceTimersByTime(1));
      expect(screen.queryByRole("status")).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});
