import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
  Lead,
  LeadActivity,
  LeadContact,
  LeadFollowUp,
} from "@/lib/leads-api";
import { renderTest } from "@/test/helpers/render";

import { LeadCrmPanel } from "./lead-crm-panel";

const mocks = vi.hoisted(() => ({
  getLead: vi.fn(),
  listLeadActivities: vi.fn(),
  listLeadCalls: vi.fn(),
  listLeadContacts: vi.fn(),
  listLeadFollowUps: vi.fn(),
  createLeadContact: vi.fn(),
  logLeadCall: vi.fn(),
  scheduleLeadFollowUp: vi.fn(),
  onOpenChange: vi.fn(),
  onLeadUpdated: vi.fn(),
}));

vi.mock("@/lib/leads-api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/leads-api")>();
  return {
    ...actual,
    getLead: mocks.getLead,
    listLeadActivities: mocks.listLeadActivities,
    listLeadCalls: mocks.listLeadCalls,
    listLeadContacts: mocks.listLeadContacts,
    listLeadFollowUps: mocks.listLeadFollowUps,
    createLeadContact: mocks.createLeadContact,
    logLeadCall: mocks.logLeadCall,
    scheduleLeadFollowUp: mocks.scheduleLeadFollowUp,
  };
});

const lead: Lead = {
  id: "lead-1",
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

const contact: LeadContact = {
  id: "contact-1",
  leadId: lead.id,
  name: "Jordan Lee",
  title: "VP Sales",
  phone: "555-2000",
  email: "jordan@acme.test",
  createdAt: "2030-01-01T12:00:00.000Z",
  updatedAt: "2030-01-01T12:00:00.000Z",
};

function callRow(body: string): LeadActivity {
  return {
    id: "activity-call",
    leadId: lead.id,
    authorId: "rep-1",
    authorName: "Dana Rep",
    type: "CALL",
    body,
    disposition: "INTERESTED",
    nextFollowUpAt: null,
    contactId: contact.id,
    contact,
    createdAt: "2030-01-02T12:00:00.000Z",
  };
}

function followUpRow(notes: string): LeadFollowUp {
  return {
    id: "follow-up-1",
    leadId: lead.id,
    createdById: "rep-1",
    createdByName: "Dana Rep",
    dueAt: "2030-05-06T14:30:00.000Z",
    notes,
    completedAt: null,
    completedById: null,
    completedByName: null,
    createdAt: "2030-01-01T12:00:00.000Z",
    updatedAt: "2030-01-01T12:00:00.000Z",
  };
}

function sectionFor(heading: string) {
  const element = screen
    .getByRole("heading", { name: heading })
    .closest("section");
  if (!element) throw new Error(`Missing section for ${heading}`);
  return within(element as HTMLElement);
}

function renderPanel() {
  return renderTest(
    <LeadCrmPanel
      lead={lead}
      onOpenChange={mocks.onOpenChange}
      onLeadUpdated={mocks.onLeadUpdated}
    />,
  );
}

describe("LeadCrmPanel activity composer", () => {
  beforeEach(() => {
    mocks.getLead.mockResolvedValue(lead);
    mocks.listLeadActivities.mockResolvedValue([]);
    mocks.listLeadCalls.mockResolvedValue([]);
    mocks.listLeadContacts.mockResolvedValue([]);
    mocks.listLeadFollowUps.mockResolvedValue([]);
    mocks.createLeadContact.mockResolvedValue(contact);
    mocks.logLeadCall.mockResolvedValue(callRow("Spoke with Jordan"));
    mocks.scheduleLeadFollowUp.mockResolvedValue(followUpRow("Send proposal"));
  });

  // C-LD-03
  it("appends a contact and refreshes the contact list", async () => {
    let contacts: LeadContact[] = [];
    mocks.listLeadContacts.mockImplementation(async () => contacts);
    mocks.createLeadContact.mockImplementation(async () => {
      contacts = [contact];
      return contact;
    });

    const user = userEvent.setup();
    renderPanel();

    expect(await screen.findByText(/No contacts yet/)).toBeInTheDocument();
    const section = sectionFor("Contacts");
    await user.type(section.getByLabelText(/^Name/), "Jordan Lee");
    await user.type(section.getByLabelText("Title"), "VP Sales");
    await user.type(section.getByLabelText("Phone"), "555-2000");
    await user.type(section.getByLabelText("Email"), "jordan@acme.test");
    await user.click(section.getByRole("button", { name: "Add contact" }));

    expect(await section.findByText("Jordan Lee")).toBeInTheDocument();
    expect(mocks.createLeadContact).toHaveBeenCalledWith(lead.id, {
      name: "Jordan Lee",
      title: "VP Sales",
      phone: "555-2000",
      email: "jordan@acme.test",
    });
    expect(mocks.listLeadContacts).toHaveBeenCalledTimes(2);
  }, 5_000);

  // C-LD-03
  it("logs a call with disposition, contact and next follow-up", async () => {
    let calls: LeadActivity[] = [];
    mocks.listLeadContacts.mockResolvedValue([contact]);
    mocks.listLeadCalls.mockImplementation(async () => calls);
    mocks.logLeadCall.mockImplementation(async () => {
      calls = [callRow("Spoke with Jordan")];
      return calls[0];
    });

    const user = userEvent.setup();
    renderPanel();

    expect(await screen.findByText("Jordan Lee")).toBeInTheDocument();
    expect(screen.getByText("No calls logged yet.")).toBeInTheDocument();
    const section = sectionFor("Log call");

    await user.click(section.getByRole("button", { name: "Call disposition" }));
    await user.click(section.getByRole("option", { name: "Interested" }));
    await user.click(
      section.getByRole("button", { name: "Contact spoken to" }),
    );
    await user.click(
      section.getByRole("option", { name: "Jordan Lee · VP Sales" }),
    );
    fireEvent.change(section.getByLabelText("Next follow-up"), {
      target: { value: "2030-05-06T10:30" },
    });
    await user.type(section.getByLabelText(/^Notes/), "Spoke with Jordan");
    await user.click(section.getByRole("button", { name: "Log call" }));

    expect(await section.findByText("Spoke with Jordan")).toBeInTheDocument();
    expect(mocks.logLeadCall).toHaveBeenCalledWith(lead.id, {
      disposition: "INTERESTED",
      notes: "Spoke with Jordan",
      followUpAt: new Date("2030-05-06T10:30").toISOString(),
      contactId: contact.id,
      updateCurrentStatus: false,
    });
    expect(mocks.onLeadUpdated).toHaveBeenCalledWith(lead);
  }, 5_000);

  // C-LD-03
  it("schedules a follow-up and reflects the new fields in the list", async () => {
    let followUps: LeadFollowUp[] = [];
    mocks.listLeadFollowUps.mockImplementation(async () => followUps);
    mocks.scheduleLeadFollowUp.mockImplementation(async () => {
      followUps = [followUpRow("Send proposal")];
      return followUps[0];
    });

    const user = userEvent.setup();
    renderPanel();

    expect(await screen.findByText("No open follow-ups.")).toBeInTheDocument();
    const section = sectionFor("Follow-ups");

    fireEvent.change(section.getByLabelText(/^Due/), {
      target: { value: "2030-05-06T10:30" },
    });
    await user.type(section.getByLabelText("Notes"), "Send proposal");
    await user.click(section.getByRole("button", { name: "Schedule" }));

    expect(await section.findByText("Send proposal")).toBeInTheDocument();
    expect(mocks.scheduleLeadFollowUp).toHaveBeenCalledWith(lead.id, {
      dueAt: new Date("2030-05-06T10:30").toISOString(),
      notes: "Send proposal",
    });
    await waitFor(() => {
      expect(mocks.onLeadUpdated).toHaveBeenCalledWith(lead);
    });
  }, 5_000);
});
