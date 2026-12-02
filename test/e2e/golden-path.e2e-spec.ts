import fs from "node:fs/promises";
import { randomUUID } from "node:crypto";

import {
  expect,
  test,
  type APIRequestContext,
  type BrowserContext,
  type Page,
} from "@playwright/test";

import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  EADS_POSITION,
  apiCall,
  applySessionToBrowser,
  approveClientSignup,
  createApprovedClient,
  createAuthenticatedApiContext,
  createEadsRepresentative,
  getAuthSession,
  uniqueEmail,
  withAdminApi,
} from "./helpers/auth";
import {
  E2E_PASSWORD,
  EXPECTED_SCORE,
  type AssessmentFixture,
  createPublishedAssessmentFixture,
} from "./helpers/assessments";
import { waitForVerificationCode } from "./helpers/mail";

const API_URL = process.env.E2E_API_URL ?? "http://localhost:3002";

type EngagementReport = {
  id: string;
  title: string;
  fileKey: string;
  publishedAt: string | null;
};

type AuditRow = {
  action: string;
  targetId?: string;
  targetType?: string;
};

function marker(label: string) {
  return `E2E-${label}-${Date.now()}-${randomUUID().slice(0, 6)}`;
}

async function expectPath(page: Page, pathname: string) {
  await expect(page).toHaveURL((url) => url.pathname === pathname, {
    timeout: 10_000,
  });
}

async function expectScore(page: Page, label = "YOUR SALES ALIGNMENT SCORE") {
  await expect(
    page
      .getByText(label, { exact: true })
      .locator("..")
      .getByText(new RegExp(`^${EXPECTED_SCORE}(?:\\D|$)`)),
  ).toBeVisible();
}

async function createEngagementItem(
  api: APIRequestContext,
  clientId: string,
  resource: "baselines" | "improvements" | "kpis" | "milestones",
  data: Record<string, unknown>,
) {
  const { response, data: created } = await apiCall<{ id: string }>(
    api,
    `/api/v1/admin/clients/${clientId}/${resource}`,
    { method: "POST", data },
  );
  expect(response.status()).toBe(201);
  return created;
}

async function uploadReport(
  api: APIRequestContext,
  clientId: string,
  input: { title: string; body: string },
) {
  const response = await api.post(
    `/api/v1/admin/clients/${clientId}/reports/upload`,
    {
      multipart: {
        title: input.title,
        type: "QUARTERLY",
        period: "2026-Q1",
        summary: `${input.title} summary`,
        file: {
          name: "golden-client-report.txt",
          mimeType: "text/plain",
          buffer: Buffer.from(input.body, "utf8"),
        },
      },
    },
  );
  expect(response.status()).toBe(201);
  const body = (await response.json()) as {
    data?: EngagementReport;
    status?: boolean;
  };
  expect(body.status).toBe(true);
  return body.data as EngagementReport;
}

async function publishReport(api: APIRequestContext, reportId: string) {
  await apiCall(api, `/api/v1/admin/reports/${reportId}/publish`, {
    method: "POST",
  });
}

test.describe("Golden path", () => {
  test("GOLDEN-01: admin provisions → client consumes → score → audit + denials", async ({
    browser,
  }) => {
    // GOLDEN-01
    const markerValue = marker("GOLDEN");
    const repEmail = uniqueEmail("golden-rep");
    const clientEmail = uniqueEmail("golden-client");
    const clientName = "Golden Client";
    const baselineMetricKey = `golden_${Date.now()}_baseline`;
    const kpiKey = `golden_${Date.now()}_kpi`;
    const baselineLabel = `${markerValue} baseline`;
    const improvementTitle = `${markerValue} improvement`;
    const milestoneTitle = `${markerValue} milestone`;
    const reportTitle = `${markerValue} report`;
    const reportBody = `golden path report body ${markerValue}`;

    const adminSession = await getAuthSession("super-admin", {
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
      category: "MASTER_ADMIN",
    });

    let assessmentFixture: AssessmentFixture | undefined;
    let adminApi: APIRequestContext | undefined;
    let clientBApi: APIRequestContext | undefined;
    const contexts: BrowserContext[] = [];

    try {
      adminApi = await createAuthenticatedApiContext(adminSession);

      // Master Admin creates a rep and approves a real browser signup client.
      const rep = await createEadsRepresentative({
        name: "Golden Rep",
        email: repEmail,
        password: E2E_PASSWORD,
      });
      const repSession = await getAuthSession(`rep:${rep.id}`, {
        email: repEmail,
        password: E2E_PASSWORD,
        category: EADS_POSITION,
      });

      const clientContext = await browser.newContext();
      contexts.push(clientContext);
      const clientPage = await clientContext.newPage();
      await clientPage.goto("/signup");
      await clientPage.getByPlaceholder("Name").fill(clientName);
      await clientPage.getByPlaceholder("Email").fill(clientEmail);
      await clientPage.getByPlaceholder("Password").fill(E2E_PASSWORD);
      await clientPage
        .getByRole("button", { name: "Submit access request" })
        .click();
      await expect(clientPage).toHaveURL((url) =>
        url.pathname.startsWith("/verification-code"),
      );

      const code = await waitForVerificationCode(clientEmail);
      for (const [index, digit] of [...code].entries()) {
        await clientPage
          .getByLabel(`Verification code digit ${index + 1}`)
          .fill(digit);
      }
      await clientPage
        .getByRole("button", { name: "Verify", exact: true })
        .click();
      await expectPath(clientPage, "/login");

      const pending = await approveClientSignup(clientEmail);
      const clientId = pending.account.id;
      expect(clientId).toBeTruthy();

      // Publish the assessment and make it the client-facing primary.
      assessmentFixture = await createPublishedAssessmentFixture("golden-01");
      const { data: primary } = await apiCall<{ id: string; slug: string }>(
        adminApi,
        "/api/v1/assessments/client-primary",
      );
      expect(primary.id).toBe(assessmentFixture.assessmentId);
      expect(primary.slug).toBe(assessmentFixture.slug);

      // Admin records baseline, improvement, KPI, milestone and a report.
      const measuredAt = new Date().toISOString();
      await createEngagementItem(adminApi, clientId, "baselines", {
        metricKey: baselineMetricKey,
        label: baselineLabel,
        value: 100,
        unit: "%",
        measuredAt,
        source: "Golden path fixture",
        area: "sales-performance",
      });
      await createEngagementItem(adminApi, clientId, "improvements", {
        title: improvementTitle,
        description: "Agreed during kickoff",
        status: "AGREED",
        area: "sales-performance",
      });
      await createEngagementItem(adminApi, clientId, "kpis", {
        metricKey: kpiKey,
        value: 20,
        target: 30,
        measuredAt,
        area: "sales-performance",
      });
      await createEngagementItem(adminApi, clientId, "milestones", {
        title: milestoneTitle,
        status: "PLANNED",
        area: "sales-performance",
      });
      const report = await uploadReport(adminApi, clientId, {
        title: reportTitle,
        body: reportBody,
      });
      expect(report.publishedAt).toBeNull();
      await publishReport(adminApi, report.id);

      const { data: adminReports } = await apiCall<EngagementReport[]>(
        adminApi,
        `/api/v1/admin/clients/${clientId}/reports`,
      );
      expect(
        adminReports.find((row) => row.id === report.id)?.publishedAt,
      ).toBeTruthy();

      // Client logs in through the UI and sees only their own published items.
      await clientPage.getByPlaceholder("Email").fill(clientEmail);
      await clientPage.getByPlaceholder("Password").fill(E2E_PASSWORD);
      await clientPage
        .getByRole("button", { name: "Log In", exact: true })
        .click();
      await expectPath(clientPage, "/dashboard");
      await expect(
        clientPage.getByRole("heading", {
          level: 1,
          name: `Welcome, ${clientName.split(" ")[0]}`,
        }),
      ).toBeVisible();
      await expect(
        clientPage.getByText(baselineLabel, { exact: true }),
      ).toBeVisible();
      await expect(
        clientPage.getByText(improvementTitle, { exact: true }),
      ).toBeVisible();
      await expect(
        clientPage.getByText(kpiKey.replace(/_/g, " "), { exact: true }),
      ).toBeVisible();
      await expect(
        clientPage.getByText(milestoneTitle, { exact: true }),
      ).toBeVisible();
      await expect(
        clientPage.getByText(reportTitle, { exact: true }),
      ).toBeVisible();
      await expect(clientPage.locator("body")).not.toContainText(
        report.fileKey,
      );

      // Client completes the published assessment; score lands in both UIs.
      await clientPage.goto("/sales-alignment-assessment");
      await expect(
        clientPage.getByRole("heading", {
          level: 1,
          name: "Sales Alignment Assessment",
        }),
      ).toBeVisible();
      await expect(
        clientPage.getByRole("heading", { name: "Rate your alignment" }),
      ).toBeVisible();
      await clientPage.locator("#q1 label").filter({ hasText: /^8$/ }).click();
      await clientPage
        .locator("#q2")
        .getByRole("button", { name: "Yes" })
        .click();
      await clientPage.locator("#q3 label").filter({ hasText: /^a$/ }).click();
      await clientPage.locator("#assessment-first-name").fill("Golden");
      await clientPage.locator("#assessment-email").fill(clientEmail);
      await clientPage.locator("#assessment-temp-password").fill(E2E_PASSWORD);
      await clientPage.getByRole("button", { name: "View My Results" }).click();

      await expect(clientPage).toHaveURL(
        (url) =>
          url.pathname.startsWith("/dashboard/results/") &&
          url.pathname.length > 20,
        { timeout: 15_000 },
      );
      const resultId = new URL(clientPage.url()).pathname.split("/").pop();
      expect(resultId).toBeTruthy();
      await expectScore(clientPage);

      const adminResult = await withAdminApi(async (context) => {
        const { data } = await apiCall<{ overallScore: number }>(
          context,
          `/api/v1/assessment-results/${resultId}`,
        );
        return data;
      });
      expect(adminResult.overallScore).toBe(EXPECTED_SCORE);

      const adminContext = await browser.newContext();
      contexts.push(adminContext);
      await applySessionToBrowser(adminContext, adminSession);
      const adminPage = await adminContext.newPage();
      await adminPage.goto(`/dashboard/results/${resultId}`);
      await expectScore(adminPage);

      // Raw API verifies the server filename; the UI verifies the download.
      const ownerDownload = await clientPage.request.get(
        `${API_URL}/api/v1/client/reports/${report.id}/download`,
      );
      expect(ownerDownload.status()).toBe(200);
      expect(ownerDownload.headers()["content-disposition"]).toContain(
        "golden-client-report.txt",
      );
      expect(await ownerDownload.text()).toContain(reportBody);

      await clientPage.goto("/dashboard");
      const reportRow = clientPage
        .locator("li")
        .filter({ hasText: reportTitle });
      await expect(reportRow).toBeVisible();
      const [download] = await Promise.all([
        clientPage.waitForEvent("download"),
        reportRow.getByRole("button", { name: "Download" }).click(),
      ]);
      // Cross-origin browser fetches cannot read Content-Disposition.
      expect(download.suggestedFilename()).toMatch(
        /^(golden-client-report\.txt|report-[0-9a-f-]+(?:\.txt)?)$/i,
      );
      const downloadPath = await download.path();
      expect(downloadPath).not.toBeNull();
      expect(await fs.readFile(downloadPath!, "utf8")).toContain(reportBody);

      // Negative: client B cannot download client A's report.
      const clientB = await createApprovedClient({
        name: "Golden Client B",
        email: uniqueEmail("golden-client-b"),
        password: E2E_PASSWORD,
      });
      const clientBSession = await getAuthSession(`client:${clientB.id}`, {
        email: clientB.email,
        password: E2E_PASSWORD,
        category: "CLIENT",
      });
      clientBApi = await createAuthenticatedApiContext(clientBSession);
      const deniedDownload = await clientBApi.fetch(
        `/api/v1/client/reports/${report.id}/download`,
      );
      expect(deniedDownload.status()).toBe(404);

      // Negative: role-based home redirects still hold after the full flow.
      await clientPage.goto("/admin");
      await expectPath(clientPage, "/dashboard");

      const repContext = await browser.newContext();
      contexts.push(repContext);
      await applySessionToBrowser(repContext, repSession);
      const repPage = await repContext.newPage();
      await repPage.goto("/leads");
      await expectPath(repPage, "/leads");
      await repPage.goto("/dashboard");
      await expectPath(repPage, "/leads");

      // Audit rows prove the full chain was recorded by the test backend.
      const audit = await withAdminApi(async (context) => {
        const ownerLogs = await apiCall<AuditRow[]>(
          context,
          `/api/v1/admin/audit-logs?${new URLSearchParams({ clientId, take: "100" }).toString()}`,
        );
        const deniedLogs = await apiCall<AuditRow[]>(
          context,
          `/api/v1/admin/audit-logs?${new URLSearchParams({
            clientId: clientB.id,
            take: "100",
          }).toString()}`,
        );
        return { ownerRows: ownerLogs.data, deniedRows: deniedLogs.data };
      });
      expect(audit.ownerRows.map((row) => row.action)).toEqual(
        expect.arrayContaining([
          "ACCESS_ALLOW",
          "CREATE",
          "PUBLISH",
          "DOWNLOAD",
        ]),
      );
      expect(audit.ownerRows).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            action: "PUBLISH",
            targetId: report.id,
          }),
          expect.objectContaining({
            action: "DOWNLOAD",
            targetId: report.id,
          }),
        ]),
      );
      expect(audit.deniedRows.map((row) => row.action)).toContain(
        "ACCESS_DENY",
      );
    } finally {
      for (const context of contexts) await context.close();
      await clientBApi?.dispose();
      await adminApi?.dispose();
      await assessmentFixture?.restorePrimary();
    }
  });
});
