import { expect, test } from "@playwright/test";

// Phase 0 foundation smoke only: proves the Playwright config and webServer
// work against a public route. Product behavior IDs start in Phase 3.
test("foundation smoke: public login page renders", async ({ page }) => {
  await page.goto("/login");

  await expect(
    page.getByRole("heading", { level: 1, name: "Authorized Access" }),
  ).toBeVisible();
});
