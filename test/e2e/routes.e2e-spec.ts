import { expect, test, type APIRequestContext } from "@playwright/test";

const NOINDEX = "noindex, nofollow, noarchive, nosnippet, noimageindex";
const NO_STORE = "no-store, must-revalidate";

async function expectProtectedHeaders(
  request: APIRequestContext,
  pathname: string,
) {
  const response = await request.get(pathname, { maxRedirects: 0 });
  const headers = response.headers();

  expect(headers["x-robots-tag"], `missing noindex header on ${pathname}`).toBe(
    NOINDEX,
  );
  expect(
    headers["cache-control"],
    `missing no-store header on ${pathname}`,
  ).toBe(NO_STORE);
  return response;
}

test.describe("E-RT shared routes", () => {
  test("E-RT-01: protected and token routes are never indexed or cached", async ({
    request,
  }) => {
    // E-RT-01
    for (const pathname of [
      "/privacy-policy",
      "/terms-of-use",
      "/login",
      "/signup",
      "/admin",
      "/crm",
      "/appointments/cancel/e2e-token",
      "/appointments/reschedule/e2e-token",
    ]) {
      await expectProtectedHeaders(request, pathname);
    }

    const legal = await request.get("/privacy-policy", { maxRedirects: 0 });
    expect([200, 307, 308]).toContain(legal.status());

    const token = await request.get("/appointments/cancel/e2e-token", {
      maxRedirects: 0,
    });
    expect(token.status()).toBe(200);
    expect(await token.text()).toContain("Cancel appointment");
  });

  test("E-RT-01: the anonymous cover page stays indexable", async ({
    request,
  }) => {
    // E-RT-01
    const cover = await request.get("/");
    expect(cover.status()).toBe(200);

    const html = await cover.text();
    expect(html).toMatch(/<meta name="robots" content="index, follow"\s*\/?>/i);
    expect(cover.headers()["x-robots-tag"] ?? "").not.toContain("noindex");

    const robots = await request.get("/robots.txt");
    expect(robots.status()).toBe(200);
    const rules = await robots.text();
    expect(rules).toContain("Allow: /");
    expect(rules).toContain("Disallow: /login");
    expect(rules).toContain("Disallow: /dashboard");
    expect(rules).toContain("Disallow: /api/");
  });
});
