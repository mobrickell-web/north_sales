import type { ReactNode } from "react";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
  Lead,
  LeadCrmTotals,
  LeadOwner,
  ListLeadsParams,
} from "@/lib/leads-api";
import { renderTest } from "@/test/helpers/render";

import { LeadsDashboard } from "./leads-dashboard";

const mocks = vi.hoisted(() => ({
  listLeads: vi.fn(),
  getLeadTotals: vi.fn(),
  listLeadAssignees: vi.fn(),
  downloadLeadsCsv: vi.fn(),
}));

vi.mock("@/lib/leads-api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/leads-api")>();
  return {
    ...actual,
    listLeads: mocks.listLeads,
    getLeadTotals: mocks.getLeadTotals,
    listLeadAssignees: mocks.listLeadAssignees,
    downloadLeadsCsv: mocks.downloadLeadsCsv,
  };
});

vi.mock("@/components/leads/leads-shell", () => ({
  LeadsShell: ({ children }: { children: ReactNode }) => (
    <main>{children}</main>
  ),
}));

vi.mock("@/components/admin/admin-website-booking-queue", () => ({
  AdminWebsiteBookingQueue: () => <div data-testid="booking-queue" />,
}));

vi.mock("@/components/leads/lead-crm-panel", () => ({
  LeadCrmPanel: () => null,
}));

vi.mock("@/components/leads/lead-dialogs", () => ({
  AddLeadNoteDialog: () => null,
  AssignLeadDialog: () => null,
  DeleteLeadDialog: () => null,
  LeadFormDialog: () => null,
  LeadStatusDialog: () => null,
  ViewLeadNotesDialog: () => null,
}));

function makeLead(id: string, companyName: string): Lead {
  return {
    id,
    ownerId: null,
    companyName,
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
    status: "NEW_PROSPECT",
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
  };
}

const acme = makeLead("lead-1", "Acme Manufacturing");
const globex = makeLead("lead-2", "Globex Ltd");

const totals: LeadCrmTotals = {
  activeLeads: 2,
  followUpsDueToday: 0,
  followUpsOverdue: 0,
  upcomingAppointments: 0,
};

const assignees: LeadOwner[] = [
  {
    id: "rep-1",
    name: "Dana Rep",
    email: "dana@acme.test",
    role: "USER",
    position: null,
  },
];

async function leadsTable() {
  return await screen.findByRole("region", { name: "Leads table" });
}

describe("LeadsDashboard", () => {
  beforeEach(() => {
    mocks.listLeads.mockImplementation(async (params: ListLeadsParams = {}) => {
      if (params.q === "missing") return [];
      if (params.q) return [globex];
      if (params.filter) return [acme];
      return [acme, globex];
    });
    mocks.getLeadTotals.mockResolvedValue(totals);
    mocks.listLeadAssignees.mockResolvedValue(assignees);
    mocks.downloadLeadsCsv.mockResolvedValue(undefined);
  });

  // C-LD-01
  it("debounces search and renders only the returned rows", async () => {
    const user = userEvent.setup();
    renderTest(<LeadsDashboard name="Dana Rep" email="dana@acme.test" />);

    expect(
      await within(await leadsTable()).findByRole("button", {
        name: "Acme Manufacturing",
      }),
    ).toBeInTheDocument();
    expect(mocks.listLeads).toHaveBeenCalledWith({});

    await user.type(
      screen.getByRole("searchbox", { name: "Search leads" }),
      "Globex",
    );

    expect(
      await within(await leadsTable()).findByRole("button", {
        name: "Globex Ltd",
      }),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(
        within(screen.getByRole("region", { name: "Leads table" })).queryByRole(
          "button",
          { name: "Acme Manufacturing" },
        ),
      ).not.toBeInTheDocument();
    });
    expect(mocks.listLeads).toHaveBeenCalledWith({ q: "Globex" });
    expect(mocks.listLeads).not.toHaveBeenCalledWith({ q: "G" });
    expect(mocks.listLeads).not.toHaveBeenCalledWith({ q: "Gl" });
  }, 5_000);

  // C-LD-01
  it("sends a clicked total as a list filter", async () => {
    const user = userEvent.setup();
    renderTest(
      <LeadsDashboard name="Admin" email="admin@acme.test" variant="admin" />,
    );

    expect(
      await within(await leadsTable()).findByRole("button", {
        name: "Acme Manufacturing",
      }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Active leads/ }));

    await waitFor(() => {
      expect(mocks.listLeads).toHaveBeenCalledWith({ filter: "active" });
    });
    expect(
      within(await leadsTable()).getByRole("button", {
        name: "Acme Manufacturing",
      }),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(
        within(screen.getByRole("region", { name: "Leads table" })).queryByRole(
          "button",
          { name: "Globex Ltd" },
        ),
      ).not.toBeInTheDocument();
    });
  }, 5_000);

  // C-LD-01
  it("shows the filtered empty state with a clear action", async () => {
    const user = userEvent.setup();
    renderTest(<LeadsDashboard name="Dana Rep" email="dana@acme.test" />);

    expect(
      await within(await leadsTable()).findByRole("button", {
        name: "Acme Manufacturing",
      }),
    ).toBeInTheDocument();

    await user.type(
      screen.getByRole("searchbox", { name: "Search leads" }),
      "missing",
    );

    expect(
      await screen.findByText("No leads match the current filters."),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(
      await within(await leadsTable()).findByRole("button", {
        name: "Acme Manufacturing",
      }),
    ).toBeInTheDocument();
  }, 5_000);
});
