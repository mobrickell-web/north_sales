import { afterEach, describe, expect, it, vi } from "vitest";

import { AdminApiError } from "./auth-api";
import {
  ANNUAL_GROSS_REVENUE_KINDS,
  ANNUAL_GROSS_REVENUE_KIND_LABELS,
  EXISTING_SALES_FORCE_LABELS,
  EXISTING_SALES_FORCE_VALUES,
  LEAD_LIST_FILTERS,
  LEAD_LIST_FILTER_LABELS,
  LEAD_STATUSES,
  LEAD_STATUS_LABELS,
  addLeadActivity,
  assignLead,
  checkLeadDuplicates,
  completeLeadFollowUp,
  completeLeadAppointment,
  createLead,
  createLeadContact,
  deleteLead,
  deleteLeadContact,
  downloadLeadsCsv,
  getLead,
  getLeadTotals,
  isLeadDuplicatesError,
  leadContactPerson,
  leadDisplayName,
  leadListPhone,
  leadOwnerLabel,
  listLeadActivities,
  listLeadCalls,
  listLeadContacts,
  listLeadFollowUps,
  listLeadAssignees,
  listLeads,
  logLeadCall,
  scheduleLeadFollowUp,
  updateLead,
  updateLeadContact,
  type LeadDuplicateHit,
} from "./leads-api";
import { stubDownloadAnchors } from "../test/helpers/download";
import {
  binaryResponse,
  errorEnvelope,
  jsonEnvelope,
  mockFetch,
} from "../test/helpers/fetch";

describe("lead display helpers", () => {
  // U-LD-01
  it("prefers company then contact name for display", () => {
    expect(leadDisplayName({ companyName: "Acme", name: "Jane Doe" })).toBe(
      "Acme",
    );
    expect(leadDisplayName({ companyName: "", name: "Jane Doe" })).toBe(
      "Jane Doe",
    );
    expect(leadDisplayName({ companyName: "", name: null })).toBe(
      "Untitled lead",
    );
  });

  // U-LD-01
  it("applies contact, phone and owner fallbacks", () => {
    const lead = {
      primaryContact: {
        id: "contact-1",
        name: "Primary",
        title: "VP Sales",
        phone: "111",
        email: "primary@example.test",
      },
      name: "Legacy Name",
      decisionMakerName: "Decision Maker",
      decisionMakerPhone: "333",
      gatekeeperName: "Gatekeeper",
      phone: "222",
      owner: {
        id: "owner-1",
        name: "Owner",
        email: "o@test",
        role: "USER",
        position: null,
      },
    };

    expect(
      leadContactPerson({
        ...lead,
        primaryContact: { ...lead.primaryContact, name: "" },
      }),
    ).toBe("Legacy Name");
    expect(leadContactPerson({ ...lead, name: null })).toBe("Primary");
    expect(
      leadContactPerson({ ...lead, primaryContact: null, name: null }),
    ).toBe("Decision Maker");
    expect(
      leadContactPerson({
        ...lead,
        primaryContact: null,
        name: null,
        decisionMakerName: null,
      }),
    ).toBe("Gatekeeper");
    expect(
      leadContactPerson({
        ...lead,
        primaryContact: null,
        name: null,
        decisionMakerName: null,
        gatekeeperName: null,
      }),
    ).toBeNull();

    expect(leadListPhone(lead)).toBe("111");
    expect(leadListPhone({ ...lead, primaryContact: null })).toBe("222");
    expect(
      leadListPhone({
        ...lead,
        primaryContact: null,
        phone: null,
      }),
    ).toBe("333");
    expect(
      leadListPhone({
        ...lead,
        primaryContact: null,
        phone: null,
        decisionMakerPhone: null,
      }),
    ).toBeNull();

    expect(leadOwnerLabel(lead)).toBe("Owner");
    expect(leadOwnerLabel({ owner: null })).toBe("Unassigned");
  });
});

describe("lead constant maps", () => {
  // U-LD-02
  it("keeps status labels in sync with the status list", () => {
    expect(Object.keys(LEAD_STATUS_LABELS)).toEqual([...LEAD_STATUSES]);
    expect(LEAD_STATUS_LABELS.NEW_PROSPECT).toBe("New Prospect");
    expect(LEAD_STATUS_LABELS.CLIENT_ACQUIRED).toBe("Client Acquired");
    expect(LEAD_STATUS_LABELS.DO_NOT_CONTACT).toBe("Do Not Contact");
  });

  // U-LD-02
  it("keeps revenue, sales-force and filter labels in sync", () => {
    expect(Object.keys(ANNUAL_GROSS_REVENUE_KIND_LABELS)).toEqual([
      ...ANNUAL_GROSS_REVENUE_KINDS,
    ]);
    expect(Object.keys(EXISTING_SALES_FORCE_LABELS)).toEqual([
      ...EXISTING_SALES_FORCE_VALUES,
    ]);
    expect(Object.keys(LEAD_LIST_FILTER_LABELS)).toEqual([
      ...LEAD_LIST_FILTERS,
    ]);
    expect(ANNUAL_GROSS_REVENUE_KIND_LABELS.ESTIMATED).toBe("Estimated");
    expect(EXISTING_SALES_FORCE_LABELS.UNKNOWN).toBe("Unknown");
    expect(LEAD_LIST_FILTER_LABELS.follow_ups_overdue).toBe(
      "Overdue follow-ups",
    );
  });
});

describe("isLeadDuplicatesError", () => {
  // U-LD-03
  it("recognizes a 409 LEAD_DUPLICATES error and preserves the payload", () => {
    const duplicates: LeadDuplicateHit[] = [
      {
        id: "lead-1",
        companyName: "Acme",
        website: "https://acme.test",
        phone: "555",
        status: "NEW_PROSPECT",
        owner: null,
        matchedOn: ["company"],
      },
    ];
    const error = new AdminApiError(409, "Possible duplicates", {
      code: "LEAD_DUPLICATES",
      duplicates,
    });

    expect(isLeadDuplicatesError(error)).toBe(true);
    if (isLeadDuplicatesError(error)) {
      expect(error.duplicates).toEqual(duplicates);
      expect(error.code).toBe("LEAD_DUPLICATES");
    }
  });

  // U-LD-03
  it("rejects plain, wrong-status and wrong-code errors", () => {
    expect(isLeadDuplicatesError(new Error("duplicates"))).toBe(false);
    expect(
      isLeadDuplicatesError(
        new AdminApiError(400, "Bad request", {
          code: "LEAD_DUPLICATES",
          duplicates: [],
        }),
      ),
    ).toBe(false);
    expect(
      isLeadDuplicatesError(
        new AdminApiError(409, "Conflict", { code: "OTHER", duplicates: [] }),
      ),
    ).toBe(false);
    expect(
      isLeadDuplicatesError(
        new AdminApiError(409, "Conflict", {
          code: "LEAD_DUPLICATES",
          duplicates: "nope",
        }),
      ),
    ).toBe(false);
  });
});

describe("leads API client", () => {
  let downloads: ReturnType<typeof stubDownloadAnchors> | null = null;

  function callSummary(init?: RequestInit) {
    return {
      method: init?.method,
      body:
        typeof init?.body === "string"
          ? (JSON.parse(init.body) as unknown)
          : undefined,
    };
  }

  afterEach(() => {
    downloads?.restore();
    downloads = null;
    vi.unstubAllGlobals();
  });

  // S-LD-01
  it("sends encoded CRUD requests and unwraps envelopes", async () => {
    const fetchMock = mockFetch(
      jsonEnvelope([{ id: "lead-1" }]),
      jsonEnvelope({ id: "lead/1" }),
      jsonEnvelope({ id: "lead-2" }),
      jsonEnvelope({ id: "lead/1" }),
    );

    await listLeads({
      q: "  Acme  ",
      status: "INTERESTED",
      ownerId: "rep/1",
      filter: "active",
    });
    await getLead("lead/1");
    await createLead({ companyName: "Acme", ownerId: "rep-1" });
    await updateLead("lead/1", { status: "CLIENT_ACQUIRED" });

    expect(
      fetchMock.mock.calls.map(([url, init]) => ({
        path: String(url).replace(/^.*(?=\/api\/v1)/, ""),
        ...callSummary(init),
      })),
    ).toEqual([
      {
        path: "/api/v1/leads?q=Acme&status=INTERESTED&ownerId=rep%2F1&filter=active",
        method: undefined,
        body: undefined,
      },
      {
        path: "/api/v1/leads/lead%2F1",
        method: undefined,
        body: undefined,
      },
      {
        path: "/api/v1/leads",
        method: "POST",
        body: { companyName: "Acme", ownerId: "rep-1" },
      },
      {
        path: "/api/v1/leads/lead%2F1",
        method: "PATCH",
        body: { status: "CLIENT_ACQUIRED" },
      },
    ]);
  });

  // S-LD-02
  it("forwards duplicate query fields and preserves a 409 duplicate payload", async () => {
    const duplicate = {
      id: "lead-1",
      companyName: "Acme",
      website: "https://acme.test",
      phone: "555",
      status: "NEW_PROSPECT" as const,
      owner: null,
      matchedOn: ["company" as const],
    };
    const fetchMock = mockFetch(
      jsonEnvelope({ duplicates: [duplicate] }),
      errorEnvelope("Possible duplicates", 409, {
        code: "LEAD_DUPLICATES",
        duplicates: [duplicate],
      }),
    );

    await expect(
      checkLeadDuplicates({
        companyName: "  Acme  ",
        website: " https://acme.test ",
        phone: " 555 ",
        excludeId: "lead/2",
      }),
    ).resolves.toEqual({ duplicates: [duplicate] });

    const createPromise = createLead({
      companyName: "Acme",
      acknowledgeDuplicates: true,
    });
    await expect(createPromise).rejects.toMatchObject({
      name: "AdminApiError",
      status: 409,
      code: "LEAD_DUPLICATES",
      duplicates: [duplicate],
    });

    expect(String(fetchMock.mock.calls[0][0])).toContain(
      "/api/v1/leads/duplicates?companyName=Acme&website=https%3A%2F%2Facme.test&phone=555&excludeId=lead%2F2",
    );
  });

  // S-LD-03
  it("routes activities, calls, contacts, follow-ups and assignments", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockImplementation(async () => jsonEnvelope({ id: "ok" }));
    vi.stubGlobal("fetch", fetchMock);

    await getLeadTotals();
    await listLeadActivities("lead/1");
    await addLeadActivity("lead/1", { type: "NOTE", body: "Called" });
    await listLeadCalls("lead/1");
    await logLeadCall("lead/1", {
      disposition: "NO_ANSWER",
      notes: "Voicemail",
    });
    await listLeadContacts("lead/1");
    await createLeadContact("lead/1", { name: "Jane" });
    await updateLeadContact("lead/1", "contact/1", { title: "VP" });
    await deleteLeadContact("lead/1", "contact/1");
    await listLeadFollowUps("lead/1");
    await scheduleLeadFollowUp("lead/1", { dueAt: "2026-12-01" });
    await completeLeadFollowUp("lead/1", "follow/1");
    await completeLeadAppointment("lead/1", { notes: "Done" });
    await assignLead("lead/1", "rep/1");
    await deleteLead("lead/1");
    await listLeadAssignees();

    expect(
      fetchMock.mock.calls.map(([url, init]) => ({
        path: String(url).replace(/^.*(?=\/api\/v1)/, ""),
        ...callSummary(init),
      })),
    ).toEqual([
      { path: "/api/v1/leads/totals", method: undefined, body: undefined },
      {
        path: "/api/v1/leads/lead%2F1/activities",
        method: undefined,
        body: undefined,
      },
      {
        path: "/api/v1/leads/lead%2F1/activities",
        method: "POST",
        body: { type: "NOTE", body: "Called" },
      },
      {
        path: "/api/v1/leads/lead%2F1/calls",
        method: undefined,
        body: undefined,
      },
      {
        path: "/api/v1/leads/lead%2F1/calls",
        method: "POST",
        body: { disposition: "NO_ANSWER", notes: "Voicemail" },
      },
      {
        path: "/api/v1/leads/lead%2F1/contacts",
        method: undefined,
        body: undefined,
      },
      {
        path: "/api/v1/leads/lead%2F1/contacts",
        method: "POST",
        body: { name: "Jane" },
      },
      {
        path: "/api/v1/leads/lead%2F1/contacts/contact%2F1",
        method: "PATCH",
        body: { title: "VP" },
      },
      {
        path: "/api/v1/leads/lead%2F1/contacts/contact%2F1",
        method: "DELETE",
        body: undefined,
      },
      {
        path: "/api/v1/leads/lead%2F1/follow-ups",
        method: undefined,
        body: undefined,
      },
      {
        path: "/api/v1/leads/lead%2F1/follow-ups",
        method: "POST",
        body: { dueAt: "2026-12-01" },
      },
      {
        path: "/api/v1/leads/lead%2F1/follow-ups/follow%2F1/complete",
        method: "POST",
        body: undefined,
      },
      {
        path: "/api/v1/leads/lead%2F1/appointment/complete",
        method: "POST",
        body: { notes: "Done" },
      },
      {
        path: "/api/v1/leads/lead%2F1/assign",
        method: "POST",
        body: { ownerId: "rep/1" },
      },
      {
        path: "/api/v1/leads/lead%2F1",
        method: "DELETE",
        body: undefined,
      },
      {
        path: "/api/v1/leads/assignees",
        method: undefined,
        body: undefined,
      },
    ]);
  });

  // S-LD-04
  it("downloads a scoped CSV with the server filename", async () => {
    downloads = stubDownloadAnchors();
    const blob = new Blob(["company,status\n"], { type: "text/csv" });
    const fetchMock = mockFetch(binaryResponse(blob, "acme-leads.csv"));

    await downloadLeadsCsv({
      q: "Acme",
      status: "INTERESTED",
      filter: "active",
    });

    expect(String(fetchMock.mock.calls[0][0])).toContain(
      "/api/v1/leads/export?q=Acme&status=INTERESTED&filter=active",
    );
    expect(downloads.createObjectURL).toHaveBeenCalledWith(blob);
    expect(downloads.click).toHaveBeenCalledTimes(1);
    const anchor = downloads.click.mock.contexts[0] as HTMLAnchorElement;
    expect(anchor.href).toBe("blob:test-download");
    expect(anchor.download).toBe("acme-leads.csv");
    expect(downloads.revokeObjectURL).toHaveBeenCalledWith(
      "blob:test-download",
    );
  });
});
