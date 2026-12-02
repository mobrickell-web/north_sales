import fs from "node:fs/promises";
import { randomUUID } from "node:crypto";

import {
  expect,
  test,
  type APIRequestContext,
  type Browser,
  type Page,
} from "@playwright/test";

import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  apiCall,
  applySessionToBrowser,
  createAuthenticatedApiContext,
  getAuthSession,
} from "./helpers/auth";
import {
  ensureLeadRepA,
  ensureLeadRepB,
  getRepSession,
} from "./helpers/fixtures";

type LeadRecord = {
  id: string;
  companyName: string;
  status: string;
  followUpAt: string | null;
  ownerId: string | null;
};

type DuplicateHit = {
  id: string;
  companyName: string;
};

function marker(label: string) {
  return `E2E-${label}-${Date.now()}-${randomUUID().slice(0, 6)}`;
}

function companyFor(markerValue: string, suffix: string) {
  return `${markerValue} ${suffix} Company`;
}

function futureDatetimeLocal() {
  const date = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
  return `${date.toISOString().slice(0, 10)}T14:30`;
}

function leadRow(page: Page, companyName: string) {
  return page.getByRole("row").filter({
    has: page.getByRole("button", { name: companyName, exact: true }),
  });
}

async function getCsv(context: APIRequestContext, query: string) {
  const response = await context.get(
    `/api/v1/leads/export?${new URLSearchParams({ q: query }).toString()}`,
  );
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("text/csv");

  const disposition = response.headers()["content-disposition"] ?? "";
  const filename = /filename="([^"]+)"/i.exec(disposition)?.[1];
  const body = await response.text();
  const csv = body.trimStart().startsWith("{")
    ? ((JSON.parse(body) as { data?: string }).data ?? body)
    : body;

  return { csv, filename };
}

test.describe("E-LD leads CRM", () => {
  test("E-LD-01: an EADS rep manages only their own leads", async ({
    browser,
  }) => {
    // E-LD-01
    const repA = await ensureLeadRepA();
    const repB = await ensureLeadRepB();
    const markerValue = marker("LD01");
    const ownCompany = companyFor(markerValue, "Own");
    const otherCompany = companyFor(markerValue, "Other");

    const sessionA = await getRepSession(repA);
    const sessionB = await getRepSession(repB);
    const apiA = await createAuthenticatedApiContext(sessionA);
    const apiB = await createAuthenticatedApiContext(sessionB);

    let browserContext: Awaited<ReturnType<Browser["newContext"]>> | undefined;
    try {
      const { data: otherLead } = await apiCall<LeadRecord>(
        apiB,
        "/api/v1/leads",
        {
          method: "POST",
          data: { companyName: otherCompany, notes: `Created by ${repB.name}` },
        },
      );

      browserContext = await browser.newContext();
      await applySessionToBrowser(browserContext, sessionA);
      const page = await browserContext.newPage();
      await page.goto("/leads");

      await page.getByRole("button", { name: "Add lead" }).first().click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel(/Company name/).fill(ownCompany);
      await dialog.getByLabel("Contact name").fill("E2E Own Contact");
      await dialog.getByRole("button", { name: "Add lead" }).click();

      const ownRow = leadRow(page, ownCompany);
      await expect(ownRow).toBeVisible();
      await expect(ownRow.getByText("E2E Own Contact")).toBeVisible();

      await ownRow
        .getByRole("button", { name: `Actions for ${ownCompany}` })
        .click();
      await page.getByRole("menuitem", { name: "Edit" }).click();
      await dialog.getByLabel("Contact name").fill("E2E Updated Contact");
      await dialog.getByRole("button", { name: "Save changes" }).click();

      await expect(ownRow.getByText("E2E Updated Contact")).toBeVisible();

      const { data: created } = await apiCall<LeadRecord[]>(
        apiA,
        `/api/v1/leads?q=${encodeURIComponent(ownCompany)}`,
      );
      expect(created).toHaveLength(1);
      expect(created[0].companyName).toBe(ownCompany);
      expect(created[0].ownerId).toBe(repA.id);

      await page.getByLabel("Search leads").fill(otherCompany);
      await expect(leadRow(page, otherCompany)).toHaveCount(0);

      const scoped = await apiCall<LeadRecord>(
        apiA,
        `/api/v1/leads/${otherLead.id}`,
        { allowError: true },
      );
      expect(scoped.response.status()).toBe(404);
    } finally {
      await apiA.dispose();
      await apiB.dispose();
      await browserContext?.close();
    }
  });

  test("E-LD-02: duplicate company is confirmed before it is saved", async ({
    browser,
  }) => {
    // E-LD-02
    const rep = await ensureLeadRepA();
    const session = await getRepSession(rep);
    const markerValue = marker("LD02");
    const companyName = companyFor(markerValue, "Duplicate");

    const api = await createAuthenticatedApiContext(session);
    let browserContext: Awaited<ReturnType<Browser["newContext"]>> | undefined;
    try {
      await apiCall(api, "/api/v1/leads", {
        method: "POST",
        data: { companyName, notes: "Original lead" },
      });

      browserContext = await browser.newContext();
      await applySessionToBrowser(browserContext, session);
      const page = await browserContext.newPage();
      await page.goto("/leads");

      await page.getByRole("button", { name: "Add lead" }).first().click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel(/Company name/).fill(companyName);
      await dialog.getByLabel("Contact name").fill("E2E Duplicate Contact");
      await dialog.getByRole("button", { name: "Add lead" }).click();

      await expect(
        dialog.getByText(
          "Possible duplicate leads found. Review the matches below, or save anyway.",
        ),
      ).toBeVisible();
      const { data: preview } = await apiCall<{
        duplicates: DuplicateHit[];
      }>(
        api,
        `/api/v1/leads/duplicates?companyName=${encodeURIComponent(companyName)}`,
      );
      expect(
        preview.duplicates.some((hit) => hit.companyName === companyName),
      ).toBe(true);

      await dialog.getByRole("button", { name: "Add anyway" }).click();
      await expect(
        page.getByRole("button", { name: companyName, exact: true }),
      ).toHaveCount(2);

      const { data: saved } = await apiCall<LeadRecord[]>(
        api,
        `/api/v1/leads?q=${encodeURIComponent(companyName)}`,
      );
      expect(saved).toHaveLength(2);
    } finally {
      await api.dispose();
      await browserContext?.close();
    }
  });

  test("E-LD-03: CSV export applies search and owner scope", async ({
    browser,
  }) => {
    // E-LD-03
    const repA = await ensureLeadRepA();
    const repB = await ensureLeadRepB();
    const markerValue = marker("LD03");
    const mine = companyFor(markerValue, "Mine");
    const theirs = companyFor(markerValue, "Theirs");

    const sessionA = await getRepSession(repA);
    const sessionB = await getRepSession(repB);
    const adminSession = await getAuthSession("super-admin", {
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
      category: "MASTER_ADMIN",
    });
    const apiA = await createAuthenticatedApiContext(sessionA);
    const apiB = await createAuthenticatedApiContext(sessionB);
    const adminApi = await createAuthenticatedApiContext(adminSession);

    let browserContext: Awaited<ReturnType<Browser["newContext"]>> | undefined;
    try {
      await apiCall(apiA, "/api/v1/leads", {
        method: "POST",
        data: { companyName: mine, notes: "Rep A export fixture" },
      });
      await apiCall(apiB, "/api/v1/leads", {
        method: "POST",
        data: { companyName: theirs, notes: "Rep B export fixture" },
      });

      browserContext = await browser.newContext();
      await applySessionToBrowser(browserContext, sessionA);
      const page = await browserContext.newPage();
      await page.goto("/leads");
      await page.getByLabel("Search leads").fill(markerValue);
      await expect(leadRow(page, mine)).toBeVisible();

      const [download] = await Promise.all([
        page.waitForEvent("download"),
        page.getByRole("button", { name: "Export CSV" }).click(),
      ]);
      expect(download.suggestedFilename()).toMatch(
        /^leads-mine-\d{4}-\d{2}-\d{2}\.csv$/,
      );
      const downloadPath = await download.path();
      expect(downloadPath).not.toBeNull();
      const repCsv = await fs.readFile(downloadPath!, "utf8");
      expect(repCsv).toContain("companyName,contactName,email,phone,status");
      expect(repCsv).toContain(mine);
      expect(repCsv).not.toContain(theirs);

      const adminExport = await getCsv(adminApi, markerValue);
      expect(adminExport.filename).toMatch(
        /^leads-all-\d{4}-\d{2}-\d{2}\.csv$/,
      );
      expect(adminExport.csv).toContain(mine);
      expect(adminExport.csv).toContain(theirs);
    } finally {
      await apiA.dispose();
      await apiB.dispose();
      await adminApi.dispose();
      await browserContext?.close();
    }
  });

  test("E-LD-04: completing a follow-up clears the lead's next date", async ({
    browser,
  }) => {
    // E-LD-04
    const rep = await ensureLeadRepA();
    const session = await getRepSession(rep);
    const companyName = companyFor(marker("LD04"), "FollowUp");
    const note = `E2E follow-up ${randomUUID().slice(0, 8)}`;

    const api = await createAuthenticatedApiContext(session);
    let browserContext: Awaited<ReturnType<Browser["newContext"]>> | undefined;
    try {
      const { data: lead } = await apiCall<LeadRecord>(api, "/api/v1/leads", {
        method: "POST",
        data: { companyName },
      });
      expect(lead.followUpAt).toBeNull();

      browserContext = await browser.newContext();
      await applySessionToBrowser(browserContext, session);
      const page = await browserContext.newPage();
      await page.goto("/leads");

      await page
        .getByRole("button", { name: companyName, exact: true })
        .click();
      const crm = page.getByRole("dialog");
      await expect(crm.getByText("Follow-ups", { exact: true })).toBeVisible();

      await crm.getByLabel(/^Due/).fill(futureDatetimeLocal());
      await crm.getByPlaceholder("What to cover").fill(note);
      await crm.getByRole("button", { name: "Schedule" }).click();

      await expect(crm.getByText(note, { exact: true })).toBeVisible();
      await crm.getByRole("button", { name: "Complete" }).click();
      await expect(crm.getByText("No open follow-ups.")).toBeVisible();

      await crm.getByRole("button", { name: "Close" }).click();
      const row = leadRow(page, companyName);
      await expect(row.getByText("None")).toBeVisible();

      const { data: refreshed } = await apiCall<LeadRecord>(
        api,
        `/api/v1/leads/${lead.id}`,
      );
      expect(refreshed.followUpAt).toBeNull();
    } finally {
      await api.dispose();
      await browserContext?.close();
    }
  });
});
