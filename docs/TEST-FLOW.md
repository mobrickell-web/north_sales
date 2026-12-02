# Frontend Automated Testing Guide

**Project:** North Sales frontend (`north_sales`) — Next.js 16.3.4 + React 19.2.8 + TypeScript + Tailwind CSS v4, App Router
**Audience:** frontend developers writing the first automated test suite
**Status:** Phase 0 (foundation), Phase 1 (pure unit/component), Phase 2 (API-client integration), the short component gap pass, all Phase 3 e2e — auth (`E-AU-01…04`), assessments/appointments (`E-AS-01…03`, `E-AP-01…02`), leads/CRM (`E-LD-01…04`), engagement (`E-EN-01…02`), shared routes (`E-RT-01`), contact (`E-CT-01…02`), health (`E-HL-01…02`) and golden path (`GOLDEN-01`) — and Phase 4 (`.github/workflows/frontend-ci.yml` + hard coverage thresholds) are ✅ **DONE**. Test dependencies, scripts, configs, shared e2e helpers/fixtures, all Phase 3 e2e specs, Phase 1 product specs, Phase 2 API-client specs, component gap-pass specs, one smoke test per runner, coverage floors, and frontend CI are in place.
**Related:** `../../backend/docs/TEST-GUIDE.md` (the backend flow this mirrors), `docs/FLOW.md`, `docs/APPOINTMENT-FLOW.md`, `docs/ADMIN-AUTH-FLOW.md`, `docs/IMPLEMENTATION-WORKFLOW.md`

> The local Next.js agent rules require reading `node_modules/next/dist/docs/` before writing code. This plan was checked against `01-app/02-guides/testing/{index,vitest,playwright,jest}.md`. Vitest + React Testing Library is the chosen unit/component stack; Playwright is the chosen e2e stack. Async Server Components are covered by e2e, not by unit tests, because Next 16 docs state that Vitest/Jest do not support them yet. Phase 0 was implemented after re-checking the local Vitest and Playwright guides.

---

## 1. Why this document exists

The frontend is feature-complete enough that manual checking is no longer enough. We need automated tests that:

1. Catch regressions when auth, role routing, CRM scoping, assessment display, booking links or engagement dashboards change.
2. Prove that the browser talks to the backend through the same-origin `/api/v1` rewrite with `credentials: "include"` so HttpOnly cookies work.
3. Prove that pure helpers behave correctly (email validation, safe redirects, timezone mapping, calendar URLs, slug mapping, toast/session state).
4. Prove that role guards and tokenized pages behave correctly in a real browser without using production data.
5. Can run on a developer machine and in CI with one command.

This document defines **what** we test, **which layer** we test it in, **how** we set it up, and **in what order** we write it.

**Explicitly out of scope:** `lib/appointment-emails.ts` is currently unreferenced; mail ownership stays in the backend test suite. Contact (`lib/contact-api.ts`, `components/layout/contact-dialog.tsx`) and health endpoints now have unit and e2e coverage.

---

## 2. Initial review findings (current state)

| Area             | Finding / current state                                                                                                                                        | Consequence for testing                                                                                                                                 |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Test files       | Phase 0 smokes, 12 Phase 1 product specs, Phase 2 API-client specs, component gap-pass specs and Phase 3 auth/assessment/appointment e2e specs + helpers exist | Runner wiring, Phase 1 helpers/components, Phase 2 API clients and component state/validation are green; auth, assessment and appointment e2e are green |
| Test tooling     | Installed — Vitest 5, RTL, user-event, jest-dom, jsdom, coverage-v8, Playwright                                                                                | Phase 0 foundation is in place; no live backend calls in unit tests                                                                                     |
| Scripts          | `test`, `test:watch`, `test:cov`, `test:e2e`, `test:e2e:ui`, `test:install:browsers`, `test:cov:all` added                                                     | `npm test` is non-watch for CI; `npm run test:watch` is for development                                                                                 |
| Framework        | Next 16.3.4, React 19.2.8, App Router with route groups `(admin)`, `(auth)`, `(legal)`, `(main)`                                                               | Use the App Router testing conventions from the local Next docs                                                                                         |
| Rendering model  | Mix of async Server Components (dashboard, admin, token pages) and Client Components (forms, dialogs, tables)                                                  | Unit/component tests only for synchronous units; use Playwright for async Server Components                                                             |
| API boundary     | Browser calls `/api/v1/*` through the rewrite in `next.config.ts`; server code calls `${NEXT_PUBLIC_API_URL}/api/v1/*` directly                                | Unit tests stub `fetch` and assert paths/credentials; e2e uses the real test backend                                                                    |
| Auth/session     | Backend sets cookies; browser stores only `north_admin_profile` in `sessionStorage`; legacy token keys are removed at module load                              | Test cookie-dependent behavior in Playwright; test profile/session helpers in jsdom                                                                     |
| Role routing     | `lib/auth-api.ts` and `lib/server-auth.ts` decide home paths and redirects for `SUPER_ADMIN`, `USER`, `SALES_REPRESENTATIVE` (incl. EADS position)             | Pure helpers get unit IDs; redirects get e2e IDs                                                                                                        |
| Protected routes | `config/protected-routes.ts` feeds `noindex`/`no-store` headers in `next.config.ts`; tokenized appointment links are also noindex but reachable                | Add e2e assertions for headers and access                                                                                                               |
| Side effects     | Backend mail/SMTP, Google OAuth, cron reminders, downloads, toasts, debounced search                                                                           | Dry-run/stub in e2e; fake timers and `fetch` mocks in unit tests                                                                                        |
| Docs             | Backend `TEST-GUIDE.md` plus frontend flow docs describe the golden path                                                                                       | Convert those flows into the e2e plan in §7–§8                                                                                                          |
| —                | Contact and health                                                                                                                                             | Covered by `U-CT-01…05`, `E-CT-01…02`, `E-HL-01…02`                                                                                                     |

### 2.1 Progress tracker

Status legend: ✅ DONE · ⬜ TODO · 🚫 SKIPPED

| Phase                                    | Status  | Deliverables                                                                                                                                                                                                                                  |
| ---------------------------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Step 0 — foundation                      | ✅ DONE | Installed deps, added scripts, `vitest.config.mts`, `playwright.config.ts`, `test/setup-tests.ts`, shared helpers, smoke tests                                                                                                                |
| Phase 1 — pure unit/component tests      | ✅ DONE | Helpers, hooks, config, pure API formatting and toast UI: `U-FN-01…02`, `U-CF-01…03`, `U-AU-01…07`, `U-SV-01…03`, `U-CL-01…04`, `U-LD-01…03`, `U-AS-01…04`, `U-UI-01`; `U-EN-01…02` cases covered inside the sales-area and server-auth specs |
| Phase 2 — API-client / integration tests | ✅ DONE | Mocked `fetch` for auth, appointments, assessments, leads, engagement, on-behalf: `S-AU-01…06`, `S-AP-01…03`, `S-AS-01…02`, `S-LD-01…04`, `S-EN-01…05`, `S-OB-01`                                                                             |
| Component gap pass                       | ✅ DONE | Cheap UI state/validation coverage before browser e2e: `U-AP-01`, `C-AP-01…04`, `C-AS-01…03`, `C-LD-01…03`, `C-EN-01…03`                                                                                                                      |
| Phase 3 — e2e tests                      | ✅ DONE | Real browser + test backend. Full `npm run test:e2e`: **57 passed** across chromium/firefox/webkit, including auth, assessments/appointments, leads/engagement/shared routes, `GOLDEN-01`, and smoke tests                                    |
| Phase 4 — CI + coverage                  | ✅ DONE | `.github/workflows/frontend-ci.yml`, hard Vitest coverage thresholds, `test:cov:all`, isolated test stack, coverage/Playwright artifacts; contact/health now included                                                                         |

**Phase 1 files (created):**

- `lib/utils.spec.ts` — `U-FN-01`, `cn()` class merge
- `hooks/use-debounced-value.spec.ts` — `U-FN-02`, fake-timer debounce
- `config/sales-areas.spec.ts` — `U-CF-01` + `U-EN-01`, normalize/infer/resolve/href/label
- `config/site.spec.ts` — `U-CF-02` + `U-AS-04`, KPI/pillar lookup helpers
- `config/blog.spec.ts` — `U-CF-03`, excerpt + protected route list
- `lib/auth-api.spec.ts` — `U-AU-01…07`, validation, roles, safe redirect, error predicates, session helpers, refresh de-dupe, auth-toast mapping
- `lib/server-auth.spec.ts` — `U-SV-01…03` + `U-EN-02`, account resolution, `serverApiFetch`, role redirects
- `lib/calendar-links.spec.ts` — `U-CL-01…04`, timezone + Google/Outlook/ICS URLs + admin appointment helpers
- `lib/leads-api.spec.ts` — `U-LD-01…03`, display fallbacks, constant maps, duplicate predicate
- `lib/assessment-results-api.spec.ts` — `U-AS-01…02`, stored-result parser + client-safe mapping
- `lib/published-assessments.spec.ts` — `U-AS-03`, slug/path mapping
- `components/shared/app-toast.spec.tsx` — `U-UI-01`, toast store, queue, dismiss, auto-dismiss and auth mapping

**Phase 2 files (created):**

- `lib/auth-api.spec.ts` — `S-AU-01…06`, request paths, envelope unwrap, 401 refresh, download filename
- `lib/appointment-api.spec.ts` — `S-AP-01`, token encode + reschedule/cancel payloads
- `lib/admin-appointments.spec.ts` — `S-AP-02…03`, tabs/query/status/accept/reject
- `lib/published-assessments.spec.ts` — `S-AS-01`, public fetch + client-primary document
- `lib/assessment-results-api.spec.ts` — `S-AS-02`, submit/claim/result endpoints
- `lib/leads-api.spec.ts` — `S-LD-01…04`, CRUD, duplicates, activities, CSV
- `lib/admin-engagement.spec.ts` — `S-EN-01…02`, engagement CRUD + reports
- `lib/client-dashboard.spec.ts` — `S-EN-03`, normalization with mocked API
- `lib/engagement-manager.spec.ts` — `S-EN-04`, manager endpoints and payload
- `lib/server-auth.spec.ts` — additional `S-EN-04`, cookie forwarding to server API reads
- `lib/client-report-api.spec.ts` — `S-EN-05`, blob download without JSON parsing
- `lib/on-behalf-api.spec.ts` — `S-OB-01`, token-gated assessment fetch/submit
- `test/helpers/fetch.ts` + `test/helpers/download.ts` — shared envelope, binary and anchor mocks

**Component gap-pass files (created):**

- `lib/appointment-api.spec.ts` — `U-AP-01`, appointment display helpers
- `components/schedule/schedule-dialoge.spec.tsx` — `C-AP-01`, schedule dialog validation/submit/success/error
- `app/appointments/reschedule/[token]/page.spec.tsx` — `C-AP-02`, reschedule token page
- `app/appointments/cancel/[token]/page.spec.tsx` — `C-AP-03`, cancel token page
- `components/schedule/add-to-calendar.spec.tsx` — `C-AP-04`, calendar dropdown
- `components/assessment/sales-alignment-assessment.spec.tsx` — `C-AS-01`, assessment answer validation/submit
- `components/client/results-dashboard.spec.tsx` — `C-AS-02`, score/pillar display and schedule trigger
- `components/admin/admin-assessment-editor.spec.tsx` — `C-AS-03`, auto-save, status flush and preview
- `components/leads/leads-dashboard.spec.tsx` — `C-LD-01`, debounced search/filter/empty state
- `components/leads/lead-dialogs.spec.tsx` — `C-LD-02`, duplicate dialog and acknowledge retry
- `components/leads/lead-crm-panel.spec.tsx` — `C-LD-03`, contact/call/follow-up composer
- `components/admin/admin-client-engagement.spec.tsx` — `C-EN-01`, manager create/update/delete controls
- `components/client/client-dashboard.spec.tsx` — `C-EN-02`, published reports and scoped sales areas
- `components/client/implementation-records.spec.tsx` — `C-EN-03`, baseline/improvement/KPI/milestone display

**Phase 3 files (all e2e slices created):**

- `test/e2e/auth.e2e-spec.ts` — `E-AU-01…04` ✅ created
- `test/e2e/helpers/auth.ts` — cached API sessions/fixtures, browser cookie application, mail approval helper ✅ created
- `test/e2e/helpers/smtp-capture.mjs` + `test/e2e/helpers/mail.ts` — local SMTP capture on `127.0.0.1:2525` ✅ created
- `test/e2e/helpers/assessments.ts` — published assessment/client/instance/on-behalf fixtures ✅ created
- `test/e2e/helpers/fixtures.ts` — cached rep/client fixtures for leads and engagement e2e ✅ created
- `test/e2e/assessments.e2e-spec.ts` — `E-AS-01…03` ✅ created
- `test/e2e/appointments.e2e-spec.ts` — `E-AP-01…02` ✅ created
- `test/e2e/leads.e2e-spec.ts` — `E-LD-01…04` ✅ created
- `test/e2e/engagement.e2e-spec.ts` — `E-EN-01…02` ✅ created
- `test/e2e/routes.e2e-spec.ts` — `E-RT-01`, noindex headers + token link access ✅ created
- `test/e2e/golden-path.e2e-spec.ts` — `GOLDEN-01`, one-test admin→client→score→audit→denials chain ✅ created
- `test/e2e/contact.e2e-spec.ts` — `E-CT-01…02` ✅ created
- `test/e2e/health.e2e-spec.ts` — `E-HL-01…02` ✅ created
- `lib/contact-api.spec.ts` — `U-CT-01…05` ✅ created

**Phase 0 verification (actual results):**

```text
npm test                       → 1 file / 1 test passed
npm run test:cov               → passed, coverage provider v8 (no thresholds yet)
npm run lint                   → 0 errors
npm run build                  → passed, 43 static pages generated
npm run test:e2e               → 3 passed (chromium / firefox / webkit smoke)
```

**Phase 1 verification (actual results):**

```text
npm test                       → 13 files / 58 tests passed
npm run test:cov               → passed, coverage provider v8 (no thresholds yet)
npm run lint                   → 0 errors, 0 warnings
npm run build                  → passed, 43 static pages generated
npm run test:e2e               → 3 passed (chromium / firefox / webkit smoke)
```

**Phase 2 verification (actual results):**

```text
npm test                       → 20 files / 93 tests passed
npm run test:cov               → passed, coverage provider v8 (no thresholds yet)
npm run lint                   → 0 errors, 0 warnings
npm run build                  → passed, 43 static pages generated
npm run test:e2e               → 3 passed (existing chromium / firefox / webkit smoke; no new e2e specs)
```

**Component gap-pass verification (actual results):**

```text
npx vitest run <gap-pass specs> → 14 files / 33 tests passed
npm test                       → 33 files / 124 tests passed
npm run test:cov               → passed, coverage provider v8 (no thresholds yet)
npm run lint                   → 0 errors, 0 warnings
npm run build                  → passed, 43 static pages generated
npm run test:e2e               → 3 passed (existing chromium / firefox / webkit smoke; no new e2e specs)
```

**Phase 3 auth verification (actual results):**

```text
npm run test:e2e -- --grep "E-AU" → 12 passed (4 specs × chromium / firefox / webkit)
npm test                       → 33 files / 124 tests passed
npm run test:cov               → 33 files / 124 tests passed; 31.05% statements, 25.72% branches, 29.18% functions, 31.43% lines (no thresholds yet)
npm run lint                   → 0 errors, 0 warnings
npm run build                  → passed
```

Auth e2e uses the isolated stack only: API `http://localhost:3002`, frontend `http://localhost:3004`, SMTP capture `127.0.0.1:2525`, test DB `north_sales_test`; no dev/production backend, real Google call or production secret. After these green runs, `playwright.config.ts` was corrected to merge `process.env` into every `webServer.env` and to probe the unprefixed `/health/live` route; a full `npm run test:e2e` re-run after that config-only fix was intentionally deferred.

**Phase 3 assessments/appointments e2e verification (actual results):**

```text
npm run test:e2e -- --grep "E-AS|E-AP" → 15 passed (5 specs × chromium / firefox / webkit)
npm test                              → 33 files / 124 tests passed
npm run test:cov                      → 33 files / 124 tests passed; 31.05% statements, 25.72% branches, 29.18% functions, 31.43% lines (no thresholds yet)
npm run lint                          → 0 errors, 0 warnings
npm run build                         → passed
```

These specs use the same isolated stack. The test API must have its seeded Super Admin in `north_sales_test`; backend e2e cleanup truncates that DB, so reseed with `INITIAL_ADMIN_EMAIL=e2e-admin@example.test INITIAL_ADMIN_PASSWORD=e2e-admin-password` before the browser run if the cached session is gone. The backend claim endpoint now honors `AUTH_COOKIE_SECURE=false` in that stack so WebKit keeps the client session after a browser submission. The on-behalf browser route is rep/admin-only (anonymous visitors redirect to `/login`), and the public assessment UI also requires a signed-in account even though `/api/v1/assessments/client-primary` is public.

**Phase 3 leads/engagement/routes e2e verification (actual results):**

```text
npm run test:e2e -- --grep "E-LD|E-EN|E-RT" → 24 passed (8 specs × chromium / firefox / webkit)
npm test                                   → 33 files / 124 tests passed
npm run test:cov                           → 33 files / 124 tests passed; 31.05% statements, 25.72% branches, 29.18% functions, 31.43% lines (no thresholds yet)
npm run lint                               → 0 errors, 0 warnings
npm run build                              → passed
```

Backend verification in the same isolated stack stayed green: `npm run lint` clean, `npm test` 12 suites / 177 tests, `npm run test:e2e` 8 suites / 22 tests, `npm run test:cov:all` 20 suites / 199 tests, and `npm run build` passed. The test DB was reseeded afterward with `INITIAL_ADMIN_EMAIL=e2e-admin@example.test INITIAL_ADMIN_PASSWORD=e2e-admin-password`. Leads and engagement fixtures are cached per browser run; all API calls from Playwright carry `Origin: http://localhost:3004` so cookie-authenticated writes pass the backend origin guard. `E-RT-01` deliberately checks both response headers and the anonymous cover page's `index, follow` metadata plus `robots.txt`.

`coverage/`, `playwright-report/`, `test-results/` and `blob-report/` are gitignored. Product phases must still end with `npm test`, `npm run build` and `npm run test:e2e` green.

---

## 3. What each test type means

### 3.1 Unit test

Tests **one small piece of logic** by calling it directly — no browser, no backend, no database. Dependencies are replaced with simple fakes.

- Example: `validateAccountEmail("  JANE@Example.com ")` returns `null`; `getSafeNextPath("https://evil.test")` returns `null`.
- Runs in milliseconds. Can have hundreds of them.
- Best for: math, validation rules, branching, formatting, slug mapping, session helpers, error predicates, hooks with fake timers.
- Tool: Vitest + jsdom.

### 3.2 Component / integration test

Tests **one React component together with its collaborators** (RTL + `userEvent`), or one API client together with a mocked `fetch`. No real HTTP server is started.

- Example: render `<LoginForm />`, type bad credentials, click submit, assert a role-based alert and that `fetch` was called with `/api/v1/auth/login` and `credentials: "include"`.
- Still fast; no Next server startup.
- Best for: form validation, dialog open/close, table filters, toast display, authorization error mapping, response-envelope unwrapping.
- Tool: Vitest + React Testing Library + `@testing-library/user-event`.

### 3.3 End-to-end (e2e) test

Boots the **real Next app in a browser**, uses the **same-origin rewrite**, and talks to the **backend test stack** described in `backend/docs/TEST-GUIDE.md`. Role guards, headers, cookies, App Router navigation and the response envelope are all active.

- Example: signup → verify code → login → dashboard → submit assessment → see score → logout.
- Slower (seconds), fewer of them.
- Best for: async Server Components, HttpOnly cookies, redirects, real browser dialogs, file downloads, noindex headers, and proving the pieces connect.
- Tool: Playwright (Chromium in local default; Chromium/Firefox/WebKit in CI plan).

### 3.4 The pyramid we will follow

```mermaid
flowchart TD
    E["E2E tests — 15%<br/>real browser + real test backend<br/>golden paths, cookies, redirects, contracts"]
    S["API-client / integration tests — 25%<br/>mocked fetch<br/>envelope, retry, query strings, downloads"]
    U["Unit / component tests — 60%<br/>pure helpers, hooks, sync components<br/>fast, many, deterministic"]

    U --> S --> E
```

**Answer to "is e2e enough?": no.** Playwright cannot cheaply force a blocked email, a malformed `AdminApiError`, a duplicate `refreshSession()` call, every timezone fallback, or a stale `sessionStorage` value. Those belong in unit/integration tests. E2E proves the wiring; unit tests prove the rules.

---

## 4. One-time setup

> §4.1–§4.4 were applied in Phase 0. The commands/config shapes below reflect the implemented foundation, except coverage thresholds, which are intentionally deferred to Phase 4. §4.5 is guidance for the later product phases.

### 4.1 Install dependencies

```bash
cd frontend/north_sales
npm i -D vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/dom @testing-library/jest-dom @testing-library/user-event @vitest/coverage-v8 @playwright/test
npx playwright install --with-deps
```

`@types/node` was bumped from `^20` to `^22` because Vitest 5 requires `@types/node@^22 || >=24`.

Why each one:

- `vitest`, `@vitejs/plugin-react`, `jsdom` — unit/component runner and browser-like environment.
- `@testing-library/react`, `@testing-library/dom`, `@testing-library/user-event`, `@testing-library/jest-dom` — render by role, simulate real user input, readable matchers.
- `@vitest/coverage-v8` — coverage provider.
- `@playwright/test` — browser e2e.
- The `@/*` alias is resolved by Vite's native `resolve.tsconfigPaths: true`; `vite-tsconfig-paths` was removed after Vite reported it as deprecated.

The local Jest guide was also read; Jest is not being added now. Vitest is simpler with the existing ESM/TypeScript/App Router setup and is the documented default for unit testing with Next 16.

### 4.2 Add scripts to `frontend/north_sales/package.json`

```json
"test": "vitest run",
"test:watch": "vitest",
"test:cov": "vitest run --coverage",
"test:e2e": "dotenv-cli -e .env -- playwright test",
"test:e2e:ui": "dotenv-cli -e .env -- playwright test --ui",
"test:install:browsers": "playwright install --with-deps",
"test:cov:all": "dotenv-cli -e .env -- vitest run --coverage && dotenv-cli -e .env -- playwright test"
```

`npm test` must be non-watch so it works in CI; use `npm run test:watch` while developing. `test:cov:all` is the convenience command: Vitest produces coverage, then Playwright verifies real flows. `dotenv-cli` loads `.env` so test processes can read variables; Playwright still applies its isolated `.env.test` test-stack overrides. Hard coverage floors are enforced in Phase 4.

### 4.3 Vitest and Playwright configs

**`frontend/north_sales/vitest.config.mts`** (unit + component + API-client tests, colocated with source):

```ts
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Vite resolves the @/* tsconfig alias natively; the old plugin is deprecated.
  resolve: { tsconfigPaths: true },
  test: {
    environment: "jsdom",
    setupFiles: ["./test/setup-tests.ts"],
    include: ["**/*.{test,spec}.{ts,tsx}"],
    exclude: ["node_modules/**", ".next/**", "test/e2e/**"],
    clearMocks: true,
    restoreMocks: true,
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "lcov"],
      reportsDirectory: "coverage/unit",
      include: [
        "lib/**/*.ts",
        "hooks/**/*.ts",
        "config/**/*.ts",
        "components/**/*.tsx",
      ],
      exclude: [
        "types/**",
        "**/*.d.ts",
        "lib/fonts.ts",
        "config/site.ts",
        "config/blog.ts",
        "app/**/layout.tsx",
      ],
      // Coverage thresholds are added in Phase 4, not during foundation.
    },
  },
});
```

**`frontend/north_sales/playwright.config.ts`**:

```ts
import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://localhost:3000";

export default defineConfig({
  testDir: "./test/e2e",
  testMatch: "**/*.e2e-spec.ts",
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL, trace: "on-first-retry" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  webServer: {
    command: process.env.CI ? "npm run build && npm run start" : "npm run dev",
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
```

Local runs use `npm run dev`; CI uses `npm run build && npm run start` because Next docs recommend testing production-like code. `reuseExistingServer` avoids port conflicts while developing.

### 4.4 Separate test backend and environment

The frontend does not own a database. Reuse the backend test stack from `backend/docs/TEST-GUIDE.md` §4.4:

- Backend runs with `.env.test` against `north_sales_test` on port 5434.
- `MAIL_DRY_RUN=true`, `REMINDERS_ENABLED=false`.
- Apply backend migrations with `npm run test:db:migrate` before e2e.
- Start backend at `http://localhost:3001`.

A throwaway **`frontend/north_sales/.env.test`** (gitignored) was created in Phase 0:

```dotenv
NEXT_PUBLIC_API_URL=http://localhost:3001
CANONICAL_HOST=
NODE_ENV=test
```

Rules:

- Never point `NEXT_PUBLIC_API_URL` at production. `NEXT_PUBLIC_*` values are inlined at build time, so set the test value **before** `npm run build` in CI.
- Unit tests must never call a live backend; they stub `fetch`.
- Playwright uses the frontend origin only (`http://localhost:3000`); the browser reaches the backend through the `/api/v1/:path*` rewrite in `next.config.ts` so cookies land on the frontend domain.
- Contact (`lib/contact-api.ts`, `test/e2e/contact.e2e-spec.ts`) and health (`test/e2e/health.e2e-spec.ts`) now have unit and e2e coverage.

### 4.5 One API contract source (critical)

Do not duplicate backend paths in test files. Call the `lib/*-api.ts` helpers wherever possible, then assert the path only in the API-client integration layer.

```text
Browser component → lib/auth-api.ts / lib/appointment-api.ts / lib/leads-api.ts
                  → fetch("/api/v1/...", { credentials: "include" })
                  → next.config.ts rewrite → backend /api/v1/...
                  → { status: true, data, meta } envelope → helper unwraps `.data`
```

Why this matters: `auth-api.ts` sends cookies with `credentials: "include"`, remaps generic 401s to "Incorrect email or password.", retries once on 401 via `refreshSession()`, and removes legacy token keys. A test that calls `fetch` directly would test a different application.

Async Server Components (`app/dashboard/**`, `app/(admin)/**`, `app/appointments/**/[token]`, `app/on-behalf/**/[token]`) must be verified through Playwright. Vitest may cover their synchronous helpers (`lib/server-auth.ts`) with mocked `next/headers`, `next/navigation` and `fetch`, but not the component render itself.

---

## 5. File layout we will use

```text
frontend/north_sales/
  vitest.config.mts
  playwright.config.ts
  test/
    setup-tests.ts
    helpers/
      fetch.ts                       <- jsonEnvelope/errorEnvelope/mockFetch
      session.ts                     <- seedAdmin/clearAdmin/sessionStorage helpers
      render.tsx                     <- RTL render + router/navigation mocks
      auth.ts                        <- Playwright login helpers (test backend only)
      factories.ts                   <- lead/appointment/result fixture builders
    e2e/
      auth.e2e-spec.ts
      assessments.e2e-spec.ts
      appointments.e2e-spec.ts
      leads.e2e-spec.ts
      engagement.e2e-spec.ts
      routes.e2e-spec.ts
      golden-path.e2e-spec.ts
  lib/
    auth-api.spec.ts                 <- unit + API-client integration
    server-auth.spec.ts
    appointment-api.spec.ts
    admin-appointments.spec.ts
    admin-assessments.spec.ts
    assessment-results-api.spec.ts
    published-assessments.spec.ts
    client-assessment-api.spec.ts
    client-dashboard.spec.ts
    leads-api.spec.ts
    admin-engagement.spec.ts
    engagement-manager.spec.ts
    calendar-links.spec.ts
    on-behalf-api.spec.ts
    utils.spec.ts
    toast.spec.ts
  hooks/
    use-debounced-value.spec.ts
  config/
    sales-areas.spec.ts
    site.spec.ts
    blog.spec.ts
    protected-routes.spec.ts
  components/
    auth/login-form.spec.tsx
    auth/signup.spec.tsx
    auth/verification-code.spec.tsx
    schedule/schedule-dialoge.spec.tsx
    schedule/add-to-calendar.spec.tsx
    leads/leads-dashboard.spec.tsx
    admin/admin-appointments.spec.tsx
    admin/admin-assessment-editor.spec.tsx
    client/client-dashboard.spec.tsx
```

Unit/component specs live next to the file they test. E2E specs live under `test/e2e/`. Phase 0 created the two configs, `test/setup-tests.ts`, the three core helpers and two smoke specs (`test/foundation-smoke.test.ts`, `test/e2e/smoke.e2e-spec.ts`); Phase 1 created the 12 product specs listed above; Phase 2 added/extended the API-client specs and extended `test/helpers/fetch.ts` plus added `test/helpers/download.ts`; the gap pass added the appointment helper and UI state/validation specs listed above. Phase 3 auth, assessment and appointment e2e files now exist; the other Phase 3 files remain TODO.

---

## 6. Shared test helpers

### 6.1 `test/setup-tests.ts`

```ts
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});
```

Do **not** globally mock `next/navigation`; import a helper only in specs that need it. Root layouts import `next/font`/`lib/fonts.ts`; do not render layouts in unit tests, and mock `lib/fonts.ts` if a component under test imports it indirectly.

### 6.2 `test/helpers/fetch.ts`

```ts
import { vi } from "vitest";

export function jsonEnvelope<T>(data: T, status = 200) {
  return new Response(
    JSON.stringify({ status: status < 400, data, meta: {} }),
    { status, headers: { "Content-Type": "application/json" } },
  );
}

export function errorEnvelope(
  message: string | string[] | undefined,
  status: number,
  extras?: Record<string, unknown>,
) {
  const body: Record<string, unknown> = { status: false, statusCode: status };
  if (message !== undefined) body.message = message;
  if (extras) Object.assign(body, extras);

  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export function binaryResponse(blob: Blob, filename: string, status = 200) {
  return new Response(blob, {
    status,
    headers: { "Content-Disposition": `attachment; filename="${filename}"` },
  });
}

export function mockFetch(...responses: Response[]) {
  const fetchMock = vi.fn<typeof fetch>();
  responses.forEach((response) => fetchMock.mockResolvedValueOnce(response));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}
```

Always restore with `vi.unstubAllGlobals()` in `afterEach` (or rely on `restoreMocks`/explicit cleanup). Use `errorEnvelope(["A", "B"], 400)` to prove array messages are joined with `", "`; use the optional `extras` argument for `code`/`duplicates` envelopes.

### 6.3 `test/helpers/download.ts`

`stubDownloadAnchors()` stubs `URL.createObjectURL`, `URL.revokeObjectURL` and `HTMLAnchorElement.prototype.click` for CSV/report download tests. Call it in a test and `restore()` it in `afterEach`; assert the clicked anchor's `download` and `href` directly.

### 6.4 `test/helpers/session.ts`

```ts
export function seedAdmin(overrides: Record<string, unknown> = {}) {
  const admin = {
    id: "admin-1",
    name: "Test Admin",
    email: "admin@example.test",
    role: "SUPER_ADMIN",
    position: null,
    ...overrides,
  };
  window.sessionStorage.setItem("north_admin_profile", JSON.stringify(admin));
  return admin;
}
```

`storeSession()` writes only `session.admin` to `north_admin_profile` and deletes legacy `north_admin_access_token` / `north_admin_refresh_token` keys. Tests must seed **after** importing `lib/auth-api.ts`, because that module removes the legacy keys at load time.

For Playwright, log in through the real UI or the test backend API. Never inject a fabricated auth cookie unless a test is specifically probing cookie handling; use throwaway accounts only.

### 6.5 Mocking rule for API-client tests

```ts
const fetchMock = mockFetch(
  jsonEnvelope({ admin: seedAdmin(), tokenType: "Bearer" }),
);

const session = await adminLogin(
  "admin@example.test",
  "pass123",
  "MASTER_ADMIN",
);

expect(fetchMock).toHaveBeenCalledWith(
  "/api/v1/auth/login",
  expect.objectContaining({
    method: "POST",
    credentials: "include",
  }),
);
expect(session.admin.role).toBe("SUPER_ADMIN");
```

Direct construction is enough; no app/server bootstrap is needed. Mock `fetch`, `next/headers`, `next/navigation`, timers and `sessionStorage` at the boundary. Do not mock RTL queries, pure helpers under test, or the response envelope shape.

---

## 7. The complete test plan

ID convention: `U-xx` unit/component, `C-xx` component state/validation, `S-xx` API-client/integration, `E-xx` e2e. Every bug fix must add an ID to this table. Rows marked ✅ are implemented in Phase 1, Phase 2 or the component gap pass; the rest remain ⬜ TODO.

### 7.1 Auth — highest priority

| ID         | Layer       | Scenario                                        | How                                                                    | Expected                                                                                                                             |
| ---------- | ----------- | ----------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| ✅ U-AU-01 | Unit        | `validateAccountEmail`                          | Trim/lowercase valid email, invalid email, blocked email               | `null` for valid, validation message for invalid, blocked message for `gotohell@gmail.com`                                           |
| ✅ U-AU-02 | Unit        | Role + home paths                               | Call `isSuperAdmin`, `isEads`, `getRoleHomePath`, `getAccountHomePath` | Admin/USER → `/dashboard`, EADS → `/leads`, other rep → `/`, unknown → `/login`                                                      |
| ✅ U-AU-03 | Unit        | `getSafeNextPath`                               | `/on-behalf/abc`, `/dashboard`, `https://evil.test`, `//evil.test`     | Only internal `/on-behalf/...` allowed; others `null`                                                                                |
| ✅ U-AU-04 | Unit        | Error predicates                                | Build `AdminApiError` 429/401/403 and pending-message `Error`          | Correct predicate true; unrelated errors false                                                                                       |
| ✅ U-AU-05 | Unit        | Session storage                                 | `storeSession`, `getStoredAdmin`, `hasSession`, `clearSession`         | Profile stored, legacy token keys absent, corrupt JSON → `null`, clear empties                                                       |
| ✅ U-AU-06 | Unit        | `refreshSession` concurrency                    | Call twice before first promise resolves                               | One refresh request, both callers get the same session; failure clears session                                                       |
| ✅ U-AU-07 | Component   | `toastAuthFailure`                              | Feed 401/403/429/pending errors into shared toast                      | Correct tone/title/message; no raw stack text                                                                                        |
| ✅ S-AU-01 | Integration | `adminLogin` success                            | Mock `fetch` with envelope                                             | Correct path + `credentials: "include"`; `.data` unwrapped; generic 401 remapped                                                     |
| ✅ S-AU-02 | Integration | `adminLogin` errors                             | 429 with/without message, 401 inactive/verified message                | 429 default retry copy; auth-specific 401 messages preserved                                                                         |
| ✅ S-AU-03 | Integration | `adminFetch` retry                              | First 401, then success; then failing refresh                          | One retry only; failed refresh clears session and rethrows original error                                                            |
| ✅ S-AU-04 | Integration | `adminDownload`                                 | Mock binary response with `Content-Disposition`                        | Blob returned, filename parsed, 401 refresh path covered                                                                             |
| ✅ S-AU-05 | Integration | Signup/verify/reset                             | Call signup, verify, resend, reset request/submit helpers              | Correct `/api/v1/auth/*` paths, methods and bodies                                                                                   |
| ✅ S-AU-06 | Integration | Access management                               | List/approve/reject/deactivate/restore client + rep helpers            | Correct encoded IDs, POST methods and envelope unwrap                                                                                |
| ✅ E-AU-01 | E2E         | Signup → verify → login → me → refresh → logout | Playwright sequence against test backend + captured SMTP code          | Dashboard reached, cookies work, session survives refresh, logout clears profile                                                     |
| ✅ E-AU-02 | E2E         | Role redirects                                  | Login as client, rep and admin; open each other's routes               | Client `/dashboard` allowed and `/leads` redirects; EADS rep `/leads` allowed and `/dashboard` redirects; admin `/dashboard` allowed |
| ✅ E-AU-03 | E2E         | Protected headers                               | `GET /dashboard`, `/login`, `/appointments/reschedule/[token]`         | `noindex, nofollow, noarchive, nosnippet, noimageindex` + `no-store, must-revalidate`; token page reachable                          |
| ✅ E-AU-04 | E2E         | Google sign-in failure path                     | Stub Google script and `/api/v1/auth/google` failure in test stack     | No real Google call; friendly alert shown, no account/cookie/session created                                                         |

**Flow we will automate for `E-AU-01`:**

```mermaid
sequenceDiagram
    participant P as Playwright page
    participant N as Next app (rewrite)
    participant B as backend test API + DB

    P->>N: /signup → POST /api/v1/auth/signup
    N->>B: POST /api/v1/auth/signup
    B-->>P: 202 + verification code captured in test backend
    P->>N: /verification-code → POST verify
    N->>B: consume code, set emailVerifiedAt
    P->>N: /login → POST login with CLIENT category
    B-->>P: 200 + HttpOnly access/refresh cookies
    P->>N: /dashboard → GET server-rendered client dashboard
    B-->>P: 200 profile + data (cookie forwarded)
    P->>N: force 401 once → adminFetch refresh
    B-->>P: new cookies after rotation
    P->>N: /logout → POST logout
    B-->>P: 200 revoked; sessionStorage profile cleared
```

### 7.2 Assessment — client-side display and public flow

Backend scoring math is already covered in `backend/docs/TEST-GUIDE.md` §7.2. Frontend tests cover what is rendered and how the API is called.

| ID         | Layer       | Scenario                                       | How                                                                                     | Expected                                                                                                                               |
| ---------- | ----------- | ---------------------------------------------- | --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| ✅ U-AS-01 | Unit        | `parseSalesAlignmentResult`                    | Valid payload, missing sections, malformed areas                                        | Normalized pillars/areas; invalid input does not crash                                                                                 |
| ✅ U-AS-02 | Unit        | `clientSafeResultToSalesAlignmentPayload`      | Pass published result with scoring config                                               | Output contains prompts/answers/results only; no answer keys or scoring config                                                         |
| ✅ U-AS-03 | Unit        | Slug/path mapping                              | `getSlugForPath`, `getPathForSlug`, unknown path                                        | `/sales-alignment-assessment` ↔ `sales-alignment`; unknown → `null`                                                                    |
| ✅ U-AS-04 | Unit        | Config KPI helpers                             | `getSalesComponentKpis`, `getPillarThemeKpis`, opening line                             | Correct values for known keys; graceful fallback for unknown                                                                           |
| ✅ S-AS-01 | Integration | `fetchPublishedAssessment`                     | Mock public endpoint                                                                    | Client-safe document from `/api/v1/assessments/{slug}`; client-primary uses `/client-primary` with `no-store`; no auth cookie required |
| ✅ S-AS-02 | Integration | Submit/claim result                            | `submitAssessmentResult`, `submitOnBehalfAssessmentResult`, `claimAssessmentResult`     | Correct endpoints/bodies; claim stores session profile on success                                                                      |
| ✅ C-AS-01 | Component   | Sales alignment form                           | Render with mocked assessment, answer all questions, submit                             | Required-answer validation, review list, one submit call with normalized answers                                                       |
| ✅ C-AS-02 | Component   | Results dashboard                              | Render mocked result payload                                                            | Overall score, pillar/area scores, `NOT_STARTED` fallback where applicable                                                             |
| ✅ C-AS-03 | Component   | Admin assessment editor                        | Change question, save, set Published/Draft                                              | Save payload normalized; status button calls correct endpoint; preview hides answer keys                                               |
| ✅ E-AS-01 | E2E         | Publish → public fetch → client submit → score | Admin publishes, public API fetch is anonymous, signed-in client submits in the browser | Client sees same 70/100 score as admin results                                                                                         |
| ✅ E-AS-02 | E2E         | On-behalf token flow                           | Rep/admin opens `/on-behalf/[token]`, submits, client views result                      | Anonymous redirects to `/login`; token page works for rep/admin, result linked to correct client                                       |
| ✅ E-AS-03 | E2E         | Cross-client denial                            | Client B opens client A's result/report URL                                             | 404/redirect, no data leak                                                                                                             |

### 7.3 Appointments and calendar links

| ID         | Layer       | Scenario                                       | How                                                                          | Expected                                                                                              |
| ---------- | ----------- | ---------------------------------------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| ✅ U-CL-01 | Unit        | `ianaForTimezone`                              | Known labels, unknown label, null                                            | Correct IANA zones; fallback `UTC`                                                                    |
| ✅ U-CL-02 | Unit        | `buildCalendarLinks`                           | Fixed UTC date + 45 min + reschedule URL                                     | Compact UTC start/end, encoded params, `.ics` token encoded, matching summary/description             |
| ✅ U-CL-03 | Unit        | URL robustness                                 | Trailing slash in `NEXT_PUBLIC_API_URL`, missing timezone/duration           | No double slash; `UTC` default; 30-minute default                                                     |
| ✅ U-CL-04 | Unit        | Admin appointment helpers                      | `buildAppointmentQuery`, `formatInTimezone`, `humanizeEnum`, tone/label maps | Correct tab/status filters and readable labels                                                        |
| ✅ U-AP-01 | Unit        | Display helpers                                | `humanizeAppointmentType`, `formatScheduledAt`                               | Enum → human label; invalid date returned unchanged; `""` → `—`                                       |
| ✅ S-AP-01 | Integration | Public appointment client                      | `getAppointmentByToken`, `rescheduleAppointment`, `cancelAppointment`        | Token `encodeURIComponent`, correct GET/PATCH/DELETE paths and JSON bodies                            |
| ✅ S-AP-02 | Integration | Error envelope                                 | 404 invalid token, 400 invalid body                                          | Error message joined/visible; no `.data` returned                                                     |
| ✅ S-AP-03 | Integration | Admin appointment API                          | List query, detail, status change, accept/reject                             | Tabs `upcoming/completed/cancelled`, search/date/pagination; status body only `COMPLETED`/`CANCELLED` |
| ✅ C-AP-01 | Component   | Schedule dialog                                | Fill form, invalid date/time, success and server error                       | Client validation, one POST, success state, friendly error alert                                      |
| ✅ C-AP-02 | Component   | Reschedule token page                          | Mock `getAppointmentByToken`, submit new slot                                | Current details shown, PATCH called, success screen with calendar dropdown                            |
| ✅ C-AP-03 | Component   | Cancel token page                              | Submit reason, cancel                                                        | DELETE called with reason, success screen has **no** calendar buttons                                 |
| ✅ C-AP-04 | Component   | Add-to-calendar dropdown                       | Click open, outside click, Escape, link attributes                           | Closes correctly, opens new tab with `rel="noopener noreferrer"`                                      |
| ✅ E-AP-01 | E2E         | Book → accept → reschedule → calendar → cancel | Full browser flow with real tokens                                           | Confirmation, admin accept, reschedule reflects new time, all three links valid, cancel reason stored |
| ✅ E-AP-02 | E2E         | Bad token/body                                 | Random token, past date, extra field                                         | 404/400 shown, no mutation                                                                            |

Reminder cron behavior is backend-owned; do not duplicate it in frontend tests.

### 7.4 Leads (CRM)

| ID         | Layer       | Scenario                             | How                                                                       | Expected                                                                   |
| ---------- | ----------- | ------------------------------------ | ------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| ✅ U-LD-01 | Unit        | Display helpers                      | `leadDisplayName`, `leadContactPerson`, `leadListPhone`, `leadOwnerLabel` | Correct fallbacks for missing name/contact/owner                           |
| ✅ U-LD-02 | Unit        | Status/revenue/filter maps           | Inspect `LEAD_STATUSES`, revenue kinds, sales-force values, filter labels | Labels and constants stay in sync                                          |
| ✅ U-LD-03 | Unit        | `isLeadDuplicatesError`              | Error with `LEAD_DUPLICATES` code, plain error                            | Correct boolean, duplicates payload preserved                              |
| ✅ S-LD-01 | Integration | List/get/create/update               | Mock `fetch` for `listLeads`, `getLead`, `createLead`, `updateLead`       | Query params encoded, envelope unwrapped, encoded ID                       |
| ✅ S-LD-02 | Integration | Duplicate handling                   | `checkLeadDuplicates`, 409 with `code` + `duplicates`                     | Payload forwarded; `AdminApiError` carries code and hits                   |
| ✅ S-LD-03 | Integration | Activities/calls/contacts/follow-ups | Call helper methods with fixture input                                    | Correct nested `/leads/:id/*` paths and methods                            |
| ✅ S-LD-04 | Integration | CSV download                         | Mock `downloadLeadsCsv` response                                          | Anchor downloads the blob with the server filename; filter params included |
| ✅ C-LD-01 | Component   | Leads table                          | Mock list, type in debounced search, change filter                        | Debounced query, correct rows, empty state                                 |
| ✅ C-LD-02 | Component   | Duplicate dialog                     | Submit duplicate lead, acknowledge, retry                                 | 409 dialog shows hits; retry includes acknowledge flag                     |
| ✅ C-LD-03 | Component   | Activity composer                    | Add call/contact/follow-up                                                | Append-only list updates; follow-up fields reflected                       |
| ✅ E-LD-01 | E2E         | Rep CRUD + scoping                   | Login as EADS rep, create/list/patch own lead                             | Own lead visible; other rep's lead 404/denied                              |
| ✅ E-LD-02 | E2E         | Duplicate 409 → acknowledge          | Same company twice                                                        | Duplicate code shown, retry succeeds                                       |
| ✅ E-LD-03 | E2E         | CSV export                           | Admin and rep export with `?q`                                            | `text/csv`, scoped rows, filename header                                   |
| ✅ E-LD-04 | E2E         | Follow-up sync                       | Schedule then complete follow-up                                          | `followUpAt` clears in UI after completion                                 |

### 7.5 Engagement, dashboards, shared UI and server guards

| ID         | Layer       | Scenario                                     | How                                                                               | Expected                                                                                                                         |
| ---------- | ----------- | -------------------------------------------- | --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| ✅ U-EN-01 | Unit        | Sales-area helpers                           | `normalizeSalesAreaId`, `inferSalesAreaId`, `resolveSalesAreaId`, `salesAreaHref` | Known IDs normalized, unknown → null, `clientId` appended for links                                                              |
| ✅ U-EN-02 | Unit        | `getServerAccount`                           | Mock `headers()` + `fetch` with envelope, 401/500, malformed body                 | Valid account returned; all error/malformed cases `null`, never throws                                                           |
| ✅ U-SV-01 | Unit        | `serverApiFetch`                             | Missing cookie, non-ok, array message, enveloped success                          | `ServerApiError(401)` without cookie; status/message preserved; `.data` unwrapped                                                |
| ✅ U-SV-02 | Unit        | `requireAccount` / `requireAssessmentAccess` | Mock account roles                                                                | Anonymous → `/login`; unknown role denied; signed-in roles allowed                                                               |
| ✅ U-SV-03 | Unit        | Role redirects                               | `requireRepresentative`, `requireSuperAdmin`, `requireClient`                     | USER → `/dashboard`, rep → `/`, admin → allowed, mismatches redirected                                                           |
| ✅ S-EN-01 | Integration | Admin engagement CRUD                        | Mock helpers for baseline/improvement/KPI/milestone create/update/delete          | Correct `/api/v1/admin/clients/:clientId/...` paths and encoded `clientId` scoping                                               |
| ✅ S-EN-02 | Integration | Reports                                      | Upload (FormData), update, publish, delete                                        | File not JSON-stringified, publish uses id only, delete scoped by client                                                         |
| ✅ S-EN-03 | Integration | Client dashboard normalization               | Mock `getClientDashboard` payload                                                 | Valid steps retained, drafts keep `publishedAt: null`/`canDownload: false`, `NOT_STARTED` fallback preserved, group order stable |
| ✅ S-EN-04 | Integration | Engagement manager                           | `listManageableClients`, `getClientEngagement`, `saveClientEngagement`            | Correct manager endpoints and payload                                                                                            |
| ✅ S-EN-05 | Integration | Client report download                       | Mock blob response                                                                | Binary blob returned; no JSON parse attempted                                                                                    |
| ✅ S-OB-01 | Integration | On-behalf assessment API                     | Fetch and submit with an encoded token                                            | Correct `/api/v1/on-behalf/:token` and `/submit` paths; answers wrapped in POST body                                             |
| ✅ C-EN-01 | Component   | Admin client engagement                      | Render manager with fixture records                                               | Create/update/delete controls call correct helpers, optimistic state safe                                                        |
| ✅ C-EN-02 | Component   | Client dashboard                             | Render client fixture                                                             | Draft reports hidden; client sees only own sales areas; manager-only controls absent                                             |
| ✅ C-EN-03 | Component   | Implementation records                       | Render baseline/improvement/KPI/milestone cards                                   | Values, dates and statuses displayed from normalized data                                                                        |
| ✅ U-FN-01 | Unit        | `cn()`                                       | Conflicting Tailwind classes                                                      | Last class wins via `tailwind-merge`                                                                                             |
| ✅ U-FN-02 | Unit        | `useDebouncedValue`                          | Fake timers, rapid changes                                                        | Only final value emitted after delay; timer cleaned up                                                                           |
| ✅ U-CF-01 | Unit        | `config/sales-areas`                         | `salesAreaHref`, `salesAreaLabel`, all IDs                                        | Stable labels/ids; link includes `clientId` when passed                                                                          |
| ✅ U-CF-02 | Unit        | `config/site` KPI selectors                  | Known/unknown component + pillar keys                                             | Correct KPI arrays/strings; no crash on unknown                                                                                  |
| ✅ U-CF-03 | Unit        | `config/blog` + protected routes             | `getPostExcerpt`, `protectedRoutes`                                               | Excerpt strips markup/truncates; public `/` absent; auth/admin/token paths present                                               |
| ✅ U-UI-01 | Component   | Toast store                                  | Subscribe, queue, dismiss, auth failure                                           | Listener notified, ID removed, correct tone/text                                                                                 |
| ✅ E-EN-01 | E2E         | Admin writes → client reads                  | Admin adds baseline/KPI/milestone/report, client opens dashboard                  | Client sees own published items only; drafts hidden                                                                              |
| ✅ E-EN-02 | E2E         | Report ownership                             | Client A and B attempt same report download                                       | A succeeds, B denied; no `fileKey` in UI                                                                                         |
| ✅ E-RT-01 | E2E         | Route headers                                | Visit legal/auth/admin/token routes                                               | Protected routes noindex/no-store; public cover page indexable                                                                   |

### 7.6 Health

🚫 **SKIPPED — no frontend or backend health tests will be added in this phase.** Do not create `E-HL-*` IDs.

### 7.7 Contact / mail

🚫 **SKIPPED — no contact or frontend mail tests will be added in this phase.** Backend mail is already covered in `backend/docs/TEST-GUIDE.md` §7.7. `lib/appointment-emails.ts` has no callers and stays out of scope.

---

## 8. Golden path e2e (one test, end to end)

✅ **DONE — `test/e2e/golden-path.e2e-spec.ts` (`GOLDEN-01`, 1 test).** This mirrors the backend golden path through the browser. Verified in a fresh run with **3 passed** (chromium/firefox/webkit); it is also included in the full **57-test** `npm run test:e2e` run. Created rep and signup client, published assessment, added baseline/improvement/KPI/milestone/report, verified client visibility and score parity, verified audit rows (`ACCESS_ALLOW`, `CREATE`, `PUBLISH`, `DOWNLOAD`, `ACCESS_DENY`), downloaded report, and checked role/ownership denials.

```mermaid
flowchart TD
    A["Master Admin login"] --> B["Create rep + approve a signup client"]
    B --> C["Publish assessment"]
    C --> D["Admin adds engagement data<br/>baseline, improvement, KPI, milestone, report"]
    D --> E["Client login → dashboard shows items"]
    E --> F["Client starts + submits assessment → score"]
    F --> G["Admin results shows the same score"]
    G --> H["Client downloads own report"]
    H --> I["Audit/publish rows verified via test backend helper"]
    I --> J["Negative: client → /admin/* redirect<br/>rep → /client/* redirect<br/>client B → client A report denied"]
```

Keep this as one test so it proves the whole chain, but keep the narrower `E-*` specs for fast diagnosis.

**Golden-path verification (actual results):**

```text
npm run test:e2e -- --grep "GOLDEN-01" → 3 passed (chromium / firefox / webkit)
npm run test:e2e                     → 57 passed (full Phase 3 + smoke suite)
npm run lint                         → 0 errors, 0 warnings
npm run build                        → passed
```

The golden test uses cached real admin/rep sessions, real browser signup verification through local SMTP, API-backed admin provisioning/engagement writes, UI client login/assessment submission/report download, cached test-backend helpers for audit verification, and fresh negative-role contexts. It restores any previous client-primary assessment in `finally`; generated mail/session/fixture artifacts stay under `test-results/` and may be removed between runs after DB resets. No production backend, production DB, real Google calls or real SMTP are used. `GOLDEN-01` can be diagnosed standalone before running the full suite.

---

## 9. How we write and run tests

### 9.1 Naming and structure

- `describe("<Module> / <behavior>")`, `it("...")` with a behavior-oriented title.
- Put the section 7 ID in a comment above each test: `// U-AU-03`.
- One behavior per test. Prefer 3–5 assertions that prove one outcome.
- Arrange → Act → Assert with blank lines between sections.
- Query by role/label/text first (`getByRole`, `getByLabelText`, `findByText`), never by unstable class names.
- Use `userEvent`, not direct `.click()` where typing, focus or keyboard behavior matters.
- Do not assert "mock called 3 times" unless the call count is the behavior (e.g. refresh de-dupe).

### 9.2 Determinism rules

| Problem                | Solution                                                                                               |
| ---------------------- | ------------------------------------------------------------------------------------------------------ |
| Debounce/timers/toasts | `vi.useFakeTimers()`, `vi.setSystemTime(...)`, `advanceTimersByTime`; restore in `afterEach`           |
| Timezone formatting    | Pin `TZ=UTC` in test env or pass fixed ISO strings and assert exact output                             |
| Random tokens/data     | Factories use fixed IDs per test; create unique throwaway emails with timestamp + random suffix in e2e |
| `fetch`                | `mockFetch()` in unit/integration; never a live URL                                                    |
| Cookies                | Playwright only; jsdom asserts `credentials: "include"` on requests                                    |
| `sessionStorage`       | Seed after importing `auth-api.ts`; clear in `afterEach`                                               |
| Google OAuth           | Stub backend OAuth verification in the test stack; never call Google                                   |
| Backend state          | Reuse backend test DB + its reset helpers; Playwright uses throwaway accounts only                     |
| Next navigation        | Mock `next/navigation` per spec via `test/helpers/render.tsx`, restore after                           |
| Slow UI                | `findBy*` / `waitFor` with explicit conditions; never `waitForTimeout`                                 |
| Next/font              | Do not import layouts in unit tests; mock `lib/fonts.ts` if needed                                     |

### 9.3 Response and UI assertions

API-client tests unwrap the envelope:

```ts
expect(result).toEqual({ id: "appointment-1", status: "CONFIRMED" });
expect(fetchMock).toHaveBeenCalledWith(
  "/api/v1/appointments/manage/token%2Fone",
  expect.objectContaining({
    headers: expect.objectContaining({ "Content-Type": "application/json" }),
  }),
);
```

Component tests assert observable behavior:

```ts
await user.type(screen.getByLabelText(/email/i), "bad");
await user.click(screen.getByRole("button", { name: /sign in/i }));
expect(await screen.findByRole("alert")).toHaveTextContent(
  "Incorrect email or password.",
);
```

E2E tests assert browser-visible outcomes:

```ts
await expect(page).toHaveURL(/\/dashboard$/);
await expect(page.getByRole("heading", { name: /dashboard/i })).toBeVisible();
```

### 9.4 Commands

```bash
npm test                 # Vitest unit + component + API-client tests
npm run test:watch       # while developing
npm run test:cov         # unit coverage report in coverage/unit
npm run test:e2e         # Playwright (needs Next app + backend test stack)
npm run test:e2e:ui      # interactive Playwright UI
npm run test:cov:all     # coverage report + e2e (hard coverage thresholds; verified 57 e2e passed)
```

Before every PR: `npm run lint && npm run build && npm test && npm run test:e2e`.
CI runs `npm run test:cov:all`; unit coverage has hard thresholds and e2e must be green.

---

## 10. Coverage targets

Coverage measures only frontend source files, not tests: `lib/**`, `hooks/**`, `config/**`, and `components/**`. Exclude `node_modules/**`, `.next/**`, `test/**`, `types/**`, `*.d.ts`, `lib/fonts.ts`, large static content files (`config/site.ts`, `config/blog.ts`), App Router layouts, and anything else listed in `vitest.config.mts`. E2E verifies contracts but does not contribute to this unit coverage table. Contact/health remain 🚫 **SKIPPED**, not pending; no contact/health tests are added or required.

Verified Phase 3 baseline on the full frontend unit suite: **33 files / 124 tests**; global **31.05% statements / 25.72% branches / 29.18% functions / 31.43% lines**. Phase 4 enforces global no-regression floors in `vitest.config.mts` on `npm run test:cov`:

| Metric     | Measured (Phase 3) | Enforced CI floor |
| ---------- | -----------------: | ----------------: |
| Statements |             31.05% |               30% |
| Branches   |             25.72% |               24% |
| Functions  |             29.18% |               28% |
| Lines      |             31.43% |               30% |

These floors are intentionally slightly below measured coverage, not a claim that uncovered code is fully tested. `npm run test:cov:all` runs `dotenv-cli -e .env -- vitest run --coverage` first, then `dotenv-cli -e .env -- playwright test`. Verified `npm run test:cov:all` result: **33 files / 124 tests + 57 e2e passed**.

---

## 11. CI flow

```mermaid
flowchart LR
    A["npm ci + backend test-stack checkout"] --> B["install Playwright browsers"]
    B --> C["npm run lint"]
    C --> D["npm run build<br/>NEXT_PUBLIC_API_URL=http://localhost:3002"]
    D --> E["backend test stack<br/>north_sales_test + migrations + seed"]
    E --> F["npm run test:cov:all<br/>Vitest thresholds + Playwright"]
    F --> G["upload coverage + playwright-report artifacts"]
```

✅ **DONE — `.github/workflows/frontend-ci.yml`.** Triggers: push to `main`, PRs and manual dispatch. The job:

1. Uses throwaway `.env.test`, a `postgres:16` `north_sales_test` service on `localhost:5434`, `ci-only-*` secrets, and no production backend/data.
2. Builds with `NEXT_PUBLIC_API_URL=http://localhost:3002`; frontend `:3004`, API `:3002`, local SMTP `127.0.0.1:2525`.
3. Checks out/builds the real backend test stack, applies migrations, seeds `e2e-admin@example.test`, and never uses production secrets.
4. Runs `npm run lint`, `npm run build`, then `npm run test:cov:all`: hard unit coverage thresholds first, real-browser e2e second.
5. Uploads `frontend/north_sales/coverage/unit/` and `frontend/north_sales/playwright-report/` artifacts on success or failure.
6. Keeps Playwright `retries: 2` in CI only; does not raise retries to hide flakiness.
7. Contact and health stay 🚫 **SKIPPED**: no CI checks, test IDs, or specs for `lib/contact-api.ts`, `components/layout/contact-dialog.tsx`, backend contact routes, `E-HL-*`, or health endpoints.

Optional future addition: a repeated-run flakiness gate (three green e2e runs), matching the backend note.

---

## 12. Rollout order (what we do first)

1. **Foundation — ✅ DONE:** installed deps, added scripts, `vitest.config.mts`, `playwright.config.ts`, setup/helpers, smoke tests. Verified with `npm test`, `npm run test:cov`, `npm run lint`, `npm run build` and `npm run test:e2e` (3 browsers).
2. **Phase 1 / pure unit + component — ✅ DONE:** `U-FN-01…02`, `U-CF-01…03`, `U-AU-01…07`, `U-SV-01…03`, `U-CL-01…04`, `U-LD-01…03`, `U-AS-01…04`, `U-UI-01`; sales-area and server-account cases from `U-EN-01…02` are covered in the same specs.
3. **Phase 2 / API-client integration — ✅ DONE:** `S-AU-01…06`, `S-AP-01…03`, `S-AS-01…02`, `S-LD-01…04`, `S-EN-01…05`, `S-OB-01`.
4. **Component gap pass — ✅ DONE:** `U-AP-01`, `C-AP-01…04`, `C-AS-01…03`, `C-LD-01…03`, `C-EN-01…03`; UI state/validation is pinned before browser e2e.
5. **P0 — protect auth and routing — ✅ DONE:** auth unit (`U-AU-*`), auth integration (`S-AU-*`), auth e2e (`E-AU-01…04`, 12 browser runs) and shared-route e2e (`E-RT-01`, 2 specs × 3 browsers) are ✅ DONE.
6. **P1 — CRM — ✅ DONE:** leads helpers (`U-LD-*`), leads API (`S-LD-*`), lead components (`C-LD-01…03`) and leads e2e (`E-LD-01…04`, 12 browser runs) are ✅ DONE.
7. **P2 — appointments + assessments — ✅ DONE:** calendar helpers (`U-CL-*`), assessment parser/mappers (`U-AS-*`), API tests (`S-AP-*`, `S-AS-*`), appointment/assessment components (`U-AP-01`, `C-AP-01…04`, `C-AS-01…03`) and e2e (`E-AP-01…02`, `E-AS-01…03`, 15 browser runs) are ✅ DONE.
8. **P3 — engagement, golden path, thresholds, CI — ✅ DONE:** `S-EN-*`, engagement components (`C-EN-01…03`), engagement e2e (`E-EN-01…02`, 6 browser runs) and `GOLDEN-01` are ✅ DONE.
9. **Phase 4 — CI + coverage thresholds — ✅ DONE:** `.github/workflows/frontend-ci.yml`, hard coverage floors in `vitest.config.mts`, `npm run test:cov:all`, isolated test stack, artifacts, and CI retries. Contact and health stay 🚫 **SKIPPED**, not pending.
10. **Ongoing:** every bug fix adds a regression test with a new ID in section 7. Contact and health stay skipped.

---

## 13. Definition of done for a test

- [ ] Named with an ID from section 7 and a behavior-oriented title
- [ ] Uses no real Google, no real SMTP, no production backend and no production DB
- [ ] Passes repeatedly: `npm test && npm run test:e2e` three times in a row
- [ ] Fails when the behavior it protects is deliberately broken (sanity check)
- [ ] Runs in CI with the same commands as locally
- [ ] No `waitForTimeout` / sleeps — fake timers or conditional polling instead
- [ ] Async Server Components are covered by e2e, not by a Vitest render
- [ ] Contact/health tests were not introduced

---

## 14. Common mistakes to avoid

1. Unit-rendering async Server Components with Vitest/Jest — Next 16 docs say they are unsupported; use Playwright.
2. Pointing `NEXT_PUBLIC_API_URL` at the dev/prod backend from unit or e2e tests — use the disposable test stack.
3. Forgetting `credentials: "include"` or the same-origin rewrite — HttpOnly cookies will not land on the frontend domain.
4. Storing access/refresh tokens in `sessionStorage`/`localStorage` — the app stores only the profile; cookies are the session.
5. Globally mocking `next/navigation` or seeding session state before importing `auth-api.ts` — module-load cleanup and redirects will surprise you.
6. Using `waitForTimeout` for toasts, dialogs or network responses — wait for an explicit role/text/URL condition.
7. Snapshotting whole pages/components or testing CSS classes/Tailwind output — assert roles, text, calls and outcomes.
8. Adding contact/health tests because they exist in the codebase — they are intentionally out of scope here.
