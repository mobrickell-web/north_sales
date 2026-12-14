import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { ExecutiveMembershipDialog } from "./executive-membership-dialog";

const { signup, push } = vi.hoisted(() => ({
  signup: vi.fn().mockResolvedValue({ message: "Verification code sent" }),
  push: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/auth-api", () => ({ requestClientSignup: signup }));
vi.mock("@/lib/toast", () => ({ toast: { afterRedirect: vi.fn() } }));

it("collects the membership profile after activation and hands off to email verification", async () => {
  const user = userEvent.setup();
  render(<ExecutiveMembershipDialog />);
  await user.click(
    screen.getByRole("button", { name: /Complimentary Executive Membership/ }),
  );
  const dialog = within(screen.getByRole("dialog"));
  expect(dialog.queryByLabelText("Full Name")).toBeNull();
  await user.click(
    dialog.getByRole("button", {
      name: "Activate My Complimentary Membership",
    }),
  );

  for (const [label, value] of [
    ["Full Name", "Alex Morgan"],
    ["Executive Title", "President"],
    ["Company Name", "Example Co"],
    ["Business Email Address", "alex@example.com"],
    ["Business Phone Number", "8005550100"],
    ["Company Website", "example.com"],
    ["Create Password", "example-password"],
    ["Confirm Password", "different-password"],
  ]) {
    await user.type(dialog.getByLabelText(label), value);
  }
  await user.selectOptions(
    dialog.getByLabelText("Annual Gross Sales"),
    "Under $1 million",
  );
  await user.selectOptions(
    dialog.getByLabelText("Number of Sales Representatives"),
    "1–3",
  );
  const submit = dialog.getByRole("button", {
    name: "Create My Complimentary Membership",
  });
  await user.click(submit);
  expect(dialog.getByRole("alert")).toHaveTextContent(
    "Passwords do not match.",
  );
  expect(signup).not.toHaveBeenCalled();

  const confirmation = dialog.getByLabelText("Confirm Password");
  await user.clear(confirmation);
  await user.type(confirmation, "example-password");
  await user.click(submit);

  expect(signup).toHaveBeenCalledExactlyOnceWith({
    name: "Alex Morgan",
    email: "alex@example.com",
    password: "example-password",
    membershipProfile: {
      executiveTitle: "President",
      companyName: "Example Co",
      businessPhone: "8005550100",
      companyWebsite: "example.com",
      annualGrossSales: "Under $1 million",
      salesRepresentatives: "1–3",
    },
  });
  expect(push).toHaveBeenCalledWith(
    "/verification-code?purpose=SIGNUP&email=alex%40example.com",
  );
}, 15_000);
