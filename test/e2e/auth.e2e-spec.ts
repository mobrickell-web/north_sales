import { expect, test, type Page } from "@playwright/test";

import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  EADS_POSITION,
  applySessionToBrowser,
  approveClientSignup,
  countClientAccessRequests,
  ensureApprovedClient,
  ensureEadsRepresentative,
  getAuthSession,
  uniqueEmail,
} from "./helpers/auth";
import { waitForVerificationCode } from "./helpers/mail";

const PASSWORD = "E2ePassw0rd!";

test.describe("E-AU auth and routing", () => {
  test.describe.configure({ mode: "serial" });

  async function expectPath(page: Page, pathname: string) {
    await expect(page).toHaveURL((url) => url.pathname === pathname, {
      timeout: 10_000,
    });
  }

  test("E-AU-01: signup → verify → approve → login → refresh → logout", async ({
    page,
    context,
  }) => {
    const firstName = "E2EClient";
    const email = uniqueEmail("e-au-01");

    await page.goto("/signup");
    await page.getByPlaceholder("Name").fill(firstName);
    await page.getByPlaceholder("Email").fill(email);
    await page.getByPlaceholder("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Submit access request" }).click();
    await expect(page).toHaveURL((url) =>
      url.pathname.startsWith("/verification-code"),
    );

    const code = await waitForVerificationCode(email);
    for (const [index, digit] of [...code].entries()) {
      await page.getByLabel(`Verification code digit ${index + 1}`).fill(digit);
    }
    await page.getByRole("button", { name: "Verify", exact: true }).click();
    await expectPath(page, "/login");

    await approveClientSignup(email);

    await page.getByPlaceholder("Email").fill(email);
    await page.getByPlaceholder("Password").fill(PASSWORD);
    await page.getByRole("button", { name: "Log In", exact: true }).click();

    await expectPath(page, "/dashboard");
    await expect(
      page.getByRole("heading", { level: 1, name: `Welcome, ${firstName}` }),
    ).toBeVisible();

    const profile = await page.evaluate(async () => {
      const response = await fetch("/api/v1/auth/me", {
        credentials: "include",
      });
      const body = (await response.json()) as {
        data?: { email?: string };
      };
      return { status: response.status, email: body.data?.email };
    });
    expect(profile).toEqual({ status: 200, email });

    await page.reload();
    await expectPath(page, "/dashboard");
    await expect(
      page.getByRole("heading", { level: 1, name: `Welcome, ${firstName}` }),
    ).toBeVisible();

    const cookiesBefore = await context.cookies();
    const refreshBefore = cookiesBefore.find(
      (cookie) => cookie.name === "north_admin_refresh_token",
    )?.value;
    expect(refreshBefore).toBeTruthy();

    const refreshed = await page.evaluate(async () => {
      const response = await fetch("/api/v1/auth/refresh", {
        method: "POST",
        credentials: "include",
      });
      const body = (await response.json()) as {
        status?: boolean;
        data?: { admin?: { email?: string } };
      };
      return {
        status: response.status,
        statusFlag: body.status,
        email: body.data?.admin?.email,
      };
    });
    expect(refreshed).toEqual({
      status: 200,
      statusFlag: true,
      email,
    });

    const cookiesAfter = await context.cookies();
    const refreshAfter = cookiesAfter.find(
      (cookie) => cookie.name === "north_admin_refresh_token",
    )?.value;
    expect(refreshAfter).toBeTruthy();
    expect(refreshAfter).not.toBe(refreshBefore);

    // WebKit can lag committing rotated cookies to its network process.
    await expect
      .poll(
        () =>
          page.evaluate(async () =>
            fetch("/api/v1/auth/me", { credentials: "include" }).then(
              (response) => response.status,
            ),
          ),
        { timeout: 10_000 },
      )
      .toBe(200);

    await page.reload();
    await expectPath(page, "/dashboard");

    await page.getByRole("button", { name: "Log out" }).click();
    await expectPath(page, "/login");

    const storedProfile = await page.evaluate(() =>
      window.sessionStorage.getItem("north_admin_profile"),
    );
    expect(storedProfile).toBeNull();

    const meAfterLogout = await page.evaluate(async () =>
      fetch("/api/v1/auth/me", { credentials: "include" }).then(
        (response) => response.status,
      ),
    );
    expect(meAfterLogout).toBe(401);

    const cookiesAfterLogout = await context.cookies();
    expect(
      cookiesAfterLogout.find(
        (cookie) => cookie.name === "north_admin_access_token",
      ),
    ).toBeUndefined();
    expect(
      cookiesAfterLogout.find(
        (cookie) => cookie.name === "north_admin_refresh_token",
      ),
    ).toBeUndefined();
  });

  test("E-AU-02: role home paths and denied-route redirects", async ({
    browser,
  }) => {
    const clientEmail = await ensureApprovedClient();
    const repEmail = await ensureEadsRepresentative();

    const clientSession = await getAuthSession(`client:${clientEmail}`, {
      email: clientEmail,
      password: PASSWORD,
      category: "CLIENT",
    });
    const repSession = await getAuthSession(`rep:${repEmail}`, {
      email: repEmail,
      password: PASSWORD,
      category: EADS_POSITION,
    });
    const adminSession = await getAuthSession("super-admin", {
      email: ADMIN_EMAIL,
      password: ADMIN_PASSWORD,
      category: "MASTER_ADMIN",
    });

    async function checkRole(
      session: Awaited<ReturnType<typeof getAuthSession>>,
      homePath: string,
      deniedPath: string,
    ) {
      const roleContext = await browser.newContext();
      try {
        await applySessionToBrowser(roleContext, session);
        const rolePage = await roleContext.newPage();

        await rolePage.goto(homePath);
        await expectPath(rolePage, homePath);

        await rolePage.goto(deniedPath);
        await expectPath(rolePage, homePath);
      } finally {
        await roleContext.close();
      }
    }

    await checkRole(clientSession, "/dashboard", "/leads");
    await checkRole(repSession, "/leads", "/dashboard");
    await checkRole(adminSession, "/dashboard", "/leads");
  });

  test("E-AU-03: protected headers and token page reachability", async ({
    request,
  }) => {
    const tokenPath = "/appointments/reschedule/e2e-token";

    for (const pathname of ["/dashboard", "/login", tokenPath]) {
      const response = await request.get(pathname, { maxRedirects: 0 });
      const headers = response.headers();
      expect(
        headers["x-robots-tag"],
        `missing noindex header on ${pathname}`,
      ).toBe("noindex, nofollow, noarchive, nosnippet, noimageindex");
      expect(
        headers["cache-control"],
        `missing no-store header on ${pathname}`,
      ).toBe("no-store, must-revalidate");
    }

    const tokenResponse = await request.get(tokenPath, { maxRedirects: 0 });
    expect(tokenResponse.status()).toBe(200);
    expect(await tokenResponse.text()).toContain("Reschedule appointment");
  });

  test("E-AU-04: Google failure is friendly and creates no account", async ({
    page,
  }) => {
    const requestsBefore = await countClientAccessRequests();
    let googleScriptHits = 0;
    let googleApiHits = 0;

    await page.route(
      "https://accounts.google.com/gsi/client",
      async (route) => {
        googleScriptHits += 1;
        await route.fulfill({
          status: 200,
          contentType: "application/javascript",
          body: `
          window.google = {
            accounts: {
              id: {
                initialize: function (options) {
                  window.__e2eGoogleCallback = options.callback;
                },
                prompt: function (callback) {
                  callback({
                    isNotDisplayed: function () { return false; },
                    isSkippedMoment: function () { return false; },
                    isDismissedMoment: function () { return false; }
                  });
                  window.__e2eGoogleCallback({ credential: "e2e-fake-google-token" });
                }
              }
            }
          };
        `,
        });
      },
    );

    await page.route("**/api/v1/auth/google", async (route) => {
      googleApiHits += 1;
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          status: false,
          statusCode: 400,
          message: "Google sign-in could not be verified.",
        }),
      });
    });

    await page.goto("/login");
    await expect(
      page.getByRole("button", { name: "Continue with Google" }),
    ).toBeVisible();
    await page.waitForFunction(() =>
      Boolean(
        (window as unknown as { __e2eGoogleCallback?: unknown })
          .__e2eGoogleCallback,
      ),
    );

    await page.getByRole("button", { name: "Continue with Google" }).click();

    await expect(
      page
        .getByRole("alert")
        .filter({ hasText: "Google sign-in could not be verified." }),
    ).toBeVisible();

    expect(googleScriptHits).toBeGreaterThan(0);
    expect(googleApiHits).toBeGreaterThan(0);
    await expectPath(page, "/login");

    const storedProfile = await page.evaluate(() =>
      window.sessionStorage.getItem("north_admin_profile"),
    );
    expect(storedProfile).toBeNull();

    const cookies = await page.context().cookies();
    expect(
      cookies.find((cookie) => cookie.name === "north_admin_access_token"),
    ).toBeUndefined();
    expect(
      cookies.find((cookie) => cookie.name === "north_admin_refresh_token"),
    ).toBeUndefined();

    expect(await countClientAccessRequests()).toBe(requestsBefore);
  });
});
