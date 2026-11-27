import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AdminApiError } from "@/lib/auth-api";
import type { Lead, LeadDuplicateHit } from "@/lib/leads-api";
import { renderTest } from "@/test/helpers/render";

import { LeadFormDialog } from "./lead-dialogs";

const mocks = vi.hoisted(() => ({
  createLead: vi.fn(),
  updateLead: vi.fn(),
  onSaved: vi.fn(),
}));

vi.mock("@/lib/leads-api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/leads-api")>();
  return {
    ...actual,
    createLead: mocks.createLead,
    updateLead: mocks.updateLead,
  };
});

const duplicate: LeadDuplicateHit = {
  id: "lead-existing",
  companyName: "Acme Industries",
  website: "https://acme.test",
  phone: "555-1000",
  status: "INTERESTED",
  owner: { id: "rep-1", name: "Dana Rep", email: "dana@acme.test" },
  matchedOn: ["company"],
};

const createdLead = {
  id: "lead-new",
  ownerId: null,
  companyName: "Acme Manufacturing",
  website: null,
  name: null,
  email: null,
  phone: null,
  address: null,
  gatekeeperName: null,
  gatekeeperPhone: null,
  decisionMakerName: null,
  decisionMakerEmail: null,
  decisionMakerPhone: null,
  annualRevenue: null,
  annualGrossRevenueKind: null,
  existingSalesForce: null,
  numberOfSalesRepresentatives: null,
  salesForceSize: null,
  leadSource: null,
  status: "NEW_PROSPECT" as const,
  notQualifiedReason: null,
  followUpAt: null,
  followUpNotes: null,
  appointmentAt: null,
  appointmentNotes: null,
  appointmentCompletedAt: null,
  notes: null,
  createdAt: "2030-01-01T12:00:00.000Z",
  updatedAt: "2030-01-01T12:00:00.000Z",
  owner: null,
  primaryContact: null,
  lastContactAt: null,
} satisfies Lead;

describe("LeadFormDialog duplicate handling", () => {
  beforeEach(() => {
    mocks.createLead.mockReset();
    mocks.updateLead.mockReset();
    mocks.onSaved.mockReset();
  });

  // C-LD-02
  it("shows 409 matches and retries once with the acknowledge flag", async () => {
    mocks.createLead
      .mockRejectedValueOnce(
        new AdminApiError(409, "Possible duplicates", {
          code: "LEAD_DUPLICATES",
          duplicates: [duplicate],
        }),
      )
      .mockResolvedValueOnce(createdLead);

    const user = userEvent.setup();
    renderTest(
      <LeadFormDialog
        open
        lead={null}
        onOpenChange={vi.fn()}
        onSaved={mocks.onSaved}
      />,
    );

    const dialog = screen.getByRole("dialog");
    await user.type(
      within(dialog).getByLabelText(/Company name/),
      "Acme Manufacturing",
    );
    await user.click(within(dialog).getByRole("button", { name: "Add lead" }));

    expect(
      await within(dialog).findByText("Possible duplicates"),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("Acme Industries")).toBeInTheDocument();
    expect(within(dialog).getByText(/matched on company/)).toBeInTheDocument();
    expect(mocks.createLead).toHaveBeenCalledTimes(1);
    expect(mocks.createLead).toHaveBeenCalledWith({
      companyName: "Acme Manufacturing",
    });

    await user.click(
      within(dialog).getByRole("button", { name: "Add anyway" }),
    );

    await waitFor(() => {
      expect(mocks.onSaved).toHaveBeenCalledWith(createdLead, "created");
    });
    expect(mocks.createLead).toHaveBeenNthCalledWith(2, {
      companyName: "Acme Manufacturing",
      acknowledgeDuplicates: true,
    });
  }, 5_000);
});
