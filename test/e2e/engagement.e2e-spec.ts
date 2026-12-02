import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";

import {
  expect,
  test,
  type APIRequestContext,
  type Browser,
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
  ensureEngagementClientA,
  ensureEngagementClientB,
  getClientSession,
} from "./helpers/fixtures";

type EngagementReport = {
  id: string;
  title: string;
  originalFileName: string;
  fileKey: string;
  publishedAt: string | null;
};

type ClientDashboard = {
  clientId: string;
  baselines: Array<{ id: string; label: string }>;
  improvements: Array<{ id: string; title: string }>;
  kpis: Array<{ id: string; metricKey: string }>;
  milestones: Array<{ id: string; title: string }>;
  reports: Array<{
    id: string;
    title: string;
    publishedAt: string | null;
    canDownload: boolean;
  }>;
};

function marker(label: string) {
  return `E2E-${label}-${Date.now()}-${randomUUID().slice(0, 6)}`;
}

async function adminApiContext() {
  const session = await getAuthSession("super-admin", {
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
    category: "MASTER_ADMIN",
  });
  return createAuthenticatedApiContext(session);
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
  input: {
    title: string;
    body: string;
    fileName?: string;
  },
) {
  const fileName = input.fileName ?? "e2e-client-report.txt";
  const response = await api.post(
    `/api/v1/admin/clients/${clientId}/reports/upload`,
    {
      multipart: {
        title: input.title,
        type: "QUARTERLY",
        period: "2026-Q1",
        summary: `${input.title} summary`,
        file: {
          name: fileName,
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

test.describe("E-EN engagement", () => {
  test("E-EN-01: admin records are visible only to their client", async ({
    browser,
  }) => {
    // E-EN-01
    const clientA = await ensureEngagementClientA();
    const clientB = await ensureEngagementClientB();
    const markerValue = marker("EN01");
    const baselineLabel = `${markerValue} baseline`;
    const improvementTitle = `${markerValue} improvement`;
    const kpiKey = `${markerValue.toLowerCase().replace(/[^a-z0-9]/g, "_")}_kpi`;
    const milestoneTitle = `${markerValue} milestone`;
    const publishedTitle = `${markerValue} published report`;
    const draftTitle = `${markerValue} draft report`;
    const otherTitle = `${markerValue} other client report`;

    const admin = await adminApiContext();
    const clientASession = await getClientSession(clientA);
    const clientBSession = await getClientSession(clientB);
    const clientAApi = await createAuthenticatedApiContext(clientASession);
    const clientBApi = await createAuthenticatedApiContext(clientBSession);

    let browserContext: Awaited<ReturnType<Browser["newContext"]>> | undefined;
    try {
      await createEngagementItem(admin, clientA.id, "baselines", {
        metricKey: `${kpiKey}_baseline`,
        label: baselineLabel,
        value: 41,
        unit: "%",
        measuredAt: new Date().toISOString(),
        source: "E2E fixture",
        area: "sales-performance",
      });
      await createEngagementItem(admin, clientA.id, "improvements", {
        title: improvementTitle,
        description: "Written by the admin fixture",
        status: "IN_PROGRESS",
        area: "sales-performance",
      });
      await createEngagementItem(admin, clientA.id, "kpis", {
        metricKey: kpiKey,
        value: 52,
        target: 60,
        measuredAt: new Date().toISOString(),
        area: "sales-performance",
      });
      await createEngagementItem(admin, clientA.id, "milestones", {
        title: milestoneTitle,
        status: "PLANNED",
        startDate: new Date().toISOString(),
        area: "sales-performance",
      });

      const published = await uploadReport(admin, clientA.id, {
        title: publishedTitle,
        body: `published ${markerValue}`,
      });
      await publishReport(admin, published.id);
      await uploadReport(admin, clientA.id, {
        title: draftTitle,
        body: `draft ${markerValue}`,
        fileName: "e2e-draft-report.txt",
      });
      const otherClientReport = await uploadReport(admin, clientB.id, {
        title: otherTitle,
        body: `other client ${markerValue}`,
        fileName: "e2e-other-client-report.txt",
      });
      await publishReport(admin, otherClientReport.id);

      const { data: clientAData } = await apiCall<ClientDashboard>(
        clientAApi,
        "/api/v1/client/dashboard",
      );
      expect(clientAData.clientId).toBe(clientA.id);
      expect(clientAData.baselines.map((row) => row.label)).toContain(
        baselineLabel,
      );
      expect(clientAData.improvements.map((row) => row.title)).toContain(
        improvementTitle,
      );
      expect(clientAData.kpis.map((row) => row.metricKey)).toContain(kpiKey);
      expect(clientAData.milestones.map((row) => row.title)).toContain(
        milestoneTitle,
      );
      expect(clientAData.reports.map((row) => row.title)).toContain(
        publishedTitle,
      );
      expect(clientAData.reports.map((row) => row.title)).not.toContain(
        draftTitle,
      );
      expect(clientAData.reports.map((row) => row.title)).not.toContain(
        otherTitle,
      );
      expect(JSON.stringify(clientAData)).not.toContain(published.fileKey);

      const { data: clientBData } = await apiCall<ClientDashboard>(
        clientBApi,
        "/api/v1/client/dashboard",
      );
      expect(clientBData.clientId).toBe(clientB.id);
      expect(clientBData.reports.map((row) => row.title)).toContain(otherTitle);
      expect(clientBData.reports.map((row) => row.title)).not.toContain(
        publishedTitle,
      );
      expect(clientBData.baselines.map((row) => row.label)).not.toContain(
        baselineLabel,
      );

      browserContext = await browser.newContext();
      await applySessionToBrowser(browserContext, clientASession);
      const page = await browserContext.newPage();
      await page.goto("/dashboard");

      await expect(
        page.getByText(baselineLabel, { exact: true }),
      ).toBeVisible();
      await expect(
        page.getByText(improvementTitle, { exact: true }),
      ).toBeVisible();
      await expect(
        page.getByText(kpiKey.replace(/_/g, " "), { exact: true }),
      ).toBeVisible();
      await expect(
        page.getByText(milestoneTitle, { exact: true }),
      ).toBeVisible();
      await expect(
        page.getByText(publishedTitle, { exact: true }),
      ).toBeVisible();
      await expect(page.getByText(draftTitle, { exact: true })).toHaveCount(0);
      await expect(page.getByText(otherTitle, { exact: true })).toHaveCount(0);
      await expect(page.locator("body")).not.toContainText(published.fileKey);
    } finally {
      await admin.dispose();
      await clientAApi.dispose();
      await clientBApi.dispose();
      await browserContext?.close();
    }
  });

  test("E-EN-02: a report download is limited to its owner", async ({
    browser,
  }) => {
    // E-EN-02
    const clientA = await ensureEngagementClientA();
    const clientB = await ensureEngagementClientB();
    const markerValue = marker("EN02");
    const reportTitle = `${markerValue} owned report`;
    const reportBody = `client edition body ${markerValue}`;

    const admin = await adminApiContext();
    const clientASession = await getClientSession(clientA);
    const clientBSession = await getClientSession(clientB);
    const clientAApi = await createAuthenticatedApiContext(clientASession);
    const clientBApi = await createAuthenticatedApiContext(clientBSession);

    let browserContext: Awaited<ReturnType<Browser["newContext"]>> | undefined;
    try {
      const report = await uploadReport(admin, clientA.id, {
        title: reportTitle,
        body: reportBody,
        fileName: "e2e-owned-report.txt",
      });
      await publishReport(admin, report.id);

      const ownerDownload = await clientAApi.fetch(
        `/api/v1/client/reports/${report.id}/download`,
      );
      expect(ownerDownload.status()).toBe(200);
      expect(ownerDownload.headers()["content-type"]).toContain("text/plain");
      expect(ownerDownload.headers()["content-disposition"]).toContain(
        "e2e-owned-report.txt",
      );
      expect(await ownerDownload.text()).toContain(reportBody);

      const otherDownload = await clientBApi.fetch(
        `/api/v1/client/reports/${report.id}/download`,
      );
      expect(otherDownload.status()).toBe(404);

      const { data: reports } = await apiCall<Array<Record<string, unknown>>>(
        clientAApi,
        "/api/v1/client/reports",
      );
      expect(JSON.stringify(reports)).not.toContain("fileKey");
      expect(JSON.stringify(reports)).not.toContain(report.fileKey);

      browserContext = await browser.newContext();
      await applySessionToBrowser(browserContext, clientASession);
      const page = await browserContext.newPage();
      await page.goto("/dashboard");

      const reportRow = page.locator("li").filter({ hasText: reportTitle });
      await expect(reportRow).toBeVisible();
      await expect(page.locator("body")).not.toContainText("fileKey");
      await expect(page.locator("body")).not.toContainText(report.fileKey);

      const [download] = await Promise.all([
        page.waitForEvent("download"),
        reportRow.getByRole("button", { name: "Download" }).click(),
      ]);
      // Cross-origin browser fetches cannot read Content-Disposition, so the
      // UI falls back to report-<id>. The raw API assertion above verifies the
      // server filename; the download body verifies the UI received the file.
      expect(download.suggestedFilename()).toMatch(
        /^(e2e-owned-report\.txt|report-[0-9a-f-]+(?:\.txt)?)$/i,
      );
      const downloadPath = await download.path();
      expect(downloadPath).not.toBeNull();
      expect(await fs.readFile(downloadPath!, "utf8")).toContain(reportBody);
    } finally {
      await admin.dispose();
      await clientAApi.dispose();
      await clientBApi.dispose();
      await browserContext?.close();
    }
  });
});
