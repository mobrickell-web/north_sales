import { expect, test, type Page } from "@playwright/test";

import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  apiCall,
  applySessionToBrowser,
  getAuthSession,
  withAdminApi,
} from "./helpers/auth";
import {
  E2E_ANSWERS,
  E2E_PASSWORD,
  EXPECTED_SCORE,
  type AssessmentFixture,
  createClientFixture,
  createInstanceForClient,
  createPublishedAssessmentFixture,
  getAdminInstance,
  issueOnBehalfToken,
} from "./helpers/assessments";

const API_URL = process.env.E2E_API_URL ?? "http://localhost:3002";

async function expectScore(page: Page, label = "YOUR SALES ALIGNMENT SCORE") {
  await expect(
    page
      .getByText(label, { exact: true })
      .locator("..")
      .getByText(new RegExp(`^${EXPECTED_SCORE}(?:\\D|$)`)),
  ).toBeVisible();
}

test.describe("E-AS assessments and on-behalf flow", () => {
  test.describe.configure({ mode: "serial" });

  let fixture: AssessmentFixture | undefined;

  test.afterEach(async () => {
    await fixture?.restorePrimary();
    fixture = undefined;
  });

  test("E-AS-01: publish → public fetch → client submit → score", async ({
    browser,
    request,
  }) => {
    fixture = await createPublishedAssessmentFixture("as-01");
    const client = await createClientFixture("as-01");
    const clientSession = await getAuthSession(
      `assessment-client:${client.id}`,
      {
        email: client.email,
        password: client.password,
        category: "CLIENT",
      },
    );

    // The public endpoint exposes the newly published client-safe document
    // without an auth cookie, even though the browser UI requires a session.
    const publicFetch = await request.get(
      `${API_URL}/api/v1/assessments/client-primary`,
    );
    expect(publicFetch.status()).toBe(200);
    const publicPayload = (await publicFetch.json()) as {
      data?: { id?: string; slug?: string };
    };
    expect(publicPayload.data?.id).toBe(fixture.assessmentId);
    expect(publicPayload.data?.slug).toBe(fixture.slug);

    const publicContext = await browser.newContext();
    const adminContext = await browser.newContext();
    try {
      await applySessionToBrowser(publicContext, clientSession);
      const publicPage = await publicContext.newPage();
      await publicPage.goto("/sales-alignment-assessment");
      await expect(
        publicPage.getByRole("heading", {
          level: 1,
          name: "Sales Alignment Assessment",
        }),
      ).toBeVisible();
      await expect(
        publicPage.getByRole("heading", { name: "Rate your alignment" }),
      ).toBeVisible();

      // Public client-side scoring: q1=8, yes=10, first of four=3 → 70/100.
      await publicPage.locator("#q1 label").filter({ hasText: /^8$/ }).click();
      await publicPage
        .locator("#q2")
        .getByRole("button", { name: "Yes" })
        .click();
      await publicPage.locator("#q3 label").filter({ hasText: /^a$/ }).click();

      await publicPage.locator("#assessment-first-name").fill("E2EClient");
      await publicPage.locator("#assessment-email").fill(client.email);
      await publicPage.locator("#assessment-temp-password").fill(E2E_PASSWORD);
      await publicPage.getByRole("button", { name: "View My Results" }).click();

      await expect(publicPage).toHaveURL(
        (url) =>
          url.pathname.startsWith("/dashboard/results/") &&
          url.pathname.length > 20,
        { timeout: 15_000 },
      );
      const resultId = new URL(publicPage.url()).pathname.split("/").pop();
      expect(resultId).toBeTruthy();
      await expectScore(publicPage);

      const adminResult = await withAdminApi(async (context) => {
        const { data } = await apiCall<{ overallScore: number }>(
          context,
          `/api/v1/assessment-results/${resultId}`,
        );
        return data;
      });
      expect(adminResult.overallScore).toBe(EXPECTED_SCORE);

      const adminSession = await getAuthSession("super-admin", {
        email: ADMIN_EMAIL,
        password: ADMIN_PASSWORD,
        category: "MASTER_ADMIN",
      });
      await applySessionToBrowser(adminContext, adminSession);
      const adminPage = await adminContext.newPage();
      await adminPage.goto(`/dashboard/results/${resultId}`);
      await expectScore(adminPage);
    } finally {
      await publicContext.close();
      await adminContext.close();
    }
  });

  test("E-AS-02: on-behalf token flow links the result to the client", async ({
    browser,
  }) => {
    fixture = await createPublishedAssessmentFixture("as-02");
    const client = await createClientFixture("as-02");
    const adminSession = await getAuthSession("super-admin", {
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
      category: "MASTER_ADMIN",
    });
    const clientSession = await getAuthSession(
      `assessment-client:${client.id}`,
      {
        email: client.email,
        password: client.password,
        category: "CLIENT",
      },
    );

    const instanceId = await createInstanceForClient(
      client.id,
      fixture.assessmentId,
    );
    const token = await issueOnBehalfToken(instanceId);

    // The current implementation requires a representative/admin session;
    // anonymous visitors are sent to login rather than being allowed in.
    const anonymousContext = await browser.newContext();
    const repContext = await browser.newContext();
    const clientContext = await browser.newContext();
    try {
      const anonymousPage = await anonymousContext.newPage();
      await anonymousPage.goto(`/on-behalf/${token.token}`);
      await expect(anonymousPage).toHaveURL((url) => url.pathname === "/login");

      await applySessionToBrowser(repContext, adminSession);
      const repPage = await repContext.newPage();
      await repPage.goto(`/on-behalf/${token.token}`);
      await expect(
        repPage.getByText("Zoom on-behalf completion", { exact: true }),
      ).toBeVisible();
      await expect(
        repPage.getByRole("heading", { name: "Sales Alignment Assessment" }),
      ).toBeVisible();

      await repPage
        .locator("#ob-q-q1")
        .getByRole("button", { name: "8", exact: true })
        .click();
      await repPage
        .locator("#ob-q-q2")
        .getByRole("button", { name: /^yes$/i })
        .click();
      await repPage
        .locator("#ob-q-q3")
        .getByRole("button", { name: "a", exact: true })
        .click();
      await repPage.getByRole("button", { name: "Submit for client" }).click();

      await expect(
        repPage.getByText(
          "Assessment submitted for the client. They will see these results on their dashboard.",
        ),
      ).toBeVisible({ timeout: 15_000 });
      await expect(
        repPage
          .getByText("Overall score")
          .locator("..")
          .getByText(new RegExp(`^${EXPECTED_SCORE}`)),
      ).toBeVisible();

      const adminDetail = await getAdminInstance(instanceId);
      expect(adminDetail.clientId).toBe(client.id);
      expect(adminDetail.result?.overallScore).toBe(EXPECTED_SCORE);

      await applySessionToBrowser(clientContext, clientSession);
      const clientPage = await clientContext.newPage();
      await clientPage.goto(`/dashboard/results/${instanceId}`);
      await expectScore(clientPage, "Overall score");

      const clientApi = await clientContext.request.get(
        `${API_URL}/api/v1/client/assessment/instances/${instanceId}`,
      );
      expect(clientApi.status()).toBe(200);
      const clientPayload = (await clientApi.json()) as {
        data?: {
          instance?: { onBehalfOf?: string };
          result?: { overallScore?: number };
        };
      };
      expect(clientPayload.data?.instance?.onBehalfOf).toBe(client.id);
      expect(clientPayload.data?.result?.overallScore).toBe(EXPECTED_SCORE);
    } finally {
      await anonymousContext.close();
      await repContext.close();
      await clientContext.close();
    }
  });

  test("E-AS-03: client B cannot open client A's result", async ({
    browser,
  }) => {
    fixture = await createPublishedAssessmentFixture("as-03");
    const clientA = await createClientFixture("as-03-a");
    const clientB = await createClientFixture("as-03-b");
    const instanceId = await createInstanceForClient(
      clientA.id,
      fixture.assessmentId,
    );
    const token = await issueOnBehalfToken(instanceId);

    await withAdminApi(async (context) => {
      await apiCall(context, `/api/v1/on-behalf/${token.token}/submit`, {
        method: "POST",
        data: { answers: E2E_ANSWERS },
      });
    });
    expect((await getAdminInstance(instanceId)).result?.overallScore).toBe(
      EXPECTED_SCORE,
    );

    const clientASession = await getAuthSession(
      `assessment-client:${clientA.id}`,
      {
        email: clientA.email,
        password: clientA.password,
        category: "CLIENT",
      },
    );
    const clientBSession = await getAuthSession(
      `assessment-client:${clientB.id}`,
      {
        email: clientB.email,
        password: clientB.password,
        category: "CLIENT",
      },
    );

    const clientAContext = await browser.newContext();
    const clientBContext = await browser.newContext();
    try {
      await applySessionToBrowser(clientAContext, clientASession);
      const ownerPage = await clientAContext.newPage();
      await ownerPage.goto(`/dashboard/results/${instanceId}`);
      await expectScore(ownerPage, "Overall score");

      await applySessionToBrowser(clientBContext, clientBSession);
      const intruderPage = await clientBContext.newPage();
      await intruderPage.goto(`/dashboard/results/${instanceId}`);
      await expect(
        intruderPage.getByRole("heading", { name: "Results not found" }),
      ).toBeVisible();
      await expect(
        intruderPage.getByText(String(EXPECTED_SCORE), { exact: true }),
      ).toHaveCount(0);

      const denied = await clientBContext.request.get(
        `${API_URL}/api/v1/client/assessment/instances/${instanceId}`,
      );
      expect(denied.status()).toBe(404);
    } finally {
      await clientAContext.close();
      await clientBContext.close();
    }
  });
});
