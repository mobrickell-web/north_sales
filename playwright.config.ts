import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://localhost:3004";
const testApiUrl = process.env.E2E_API_URL ?? "http://localhost:3002";
const smtpPort = Number(process.env.E2E_SMTP_PORT ?? "2525");
const mailCaptureFile =
  process.env.E2E_MAIL_CAPTURE_FILE ?? "test-results/auth-mail.jsonl";

process.env.E2E_API_URL ??= testApiUrl;
process.env.E2E_FRONTEND_URL ??= baseURL;
process.env.E2E_MAIL_CAPTURE_FILE ??= mailCaptureFile;

// Playwright uses env as the complete child environment; keep the normal
// process environment (PATH, SystemRoot, etc.) when adding test overrides.
const webServerEnv = process.env as Record<string, string>;

export default defineConfig({
  testDir: "./test/e2e",
  testMatch: "**/*.e2e-spec.ts",
  // One worker keeps the shared test DB and auth rate limiter deterministic.
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 2 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL, trace: "on-first-retry" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  webServer: [
    {
      command: "node test/e2e/helpers/smtp-capture.mjs",
      // The SMTP socket speaks SMTP immediately, so use a TCP port probe
      // instead of Playwright's HTTP readiness request.
      port: smtpPort,
      reuseExistingServer: true,
      timeout: 30_000,
      env: {
        ...webServerEnv,
        E2E_SMTP_PORT: String(smtpPort),
        E2E_MAIL_CAPTURE_FILE: mailCaptureFile,
      },
    },
    {
      command:
        "node ./node_modules/dotenv-cli/cli.js -e ./.env.test -- node ./dist/main.js",
      // Mail templates read assets/north-logo.svg relative to the API cwd.
      cwd: "../../backend",
      // Seed-independent readiness probe: the assessment fixture used here
      // previously can be removed by backend e2e cleanup, making a real 404.
      url: `${testApiUrl}/health/live`,
      reuseExistingServer: true,
      timeout: 180_000,
      env: {
        ...webServerEnv,
        PORT: new URL(testApiUrl).port || "3002",
        APP_URL: testApiUrl,
        FRONTEND_URL: baseURL,
        MAIL_DRY_RUN: "false",
        // Three browser projects repeat signup/UI login against one API.
        AUTH_SIGNUP_THROTTLE_LIMIT: "50",
        AUTH_LOGIN_THROTTLE_LIMIT: "50",
        AUTH_COOKIE_SECURE: "false",
        SMTP_HOST: "127.0.0.1",
        SMTP_PORT: String(smtpPort),
        SMTP_USER: "e2e",
        SMTP_PASS: "e2e",
        SMTP_FROM: "north-e2e@example.test",
        SMTP_TO: "e2e-inbox@example.test",
      },
    },
    {
      command: "npm run build && npm run start -- -p 3004",
      url: baseURL,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
      env: {
        ...webServerEnv,
        NEXT_PUBLIC_API_URL: testApiUrl,
        NEXT_PUBLIC_GOOGLE_CLIENT_ID:
          process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ??
          "e2e-google-client-id.apps.googleusercontent.com",
        E2E_API_URL: testApiUrl,
        E2E_FRONTEND_URL: baseURL,
        E2E_MAIL_CAPTURE_FILE: mailCaptureFile,
      },
    },
  ],
});
