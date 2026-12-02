import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import { request as playwrightRequest } from "@playwright/test";
import type {
  APIRequestContext,
  APIResponse,
  BrowserContext,
} from "@playwright/test";

const API_URL = process.env.E2E_API_URL ?? "http://localhost:3002";
export const FRONTEND_URL =
  process.env.E2E_FRONTEND_URL ?? "http://localhost:3004";
const SESSION_CACHE_FILE = path.resolve(
  process.env.E2E_SESSION_CACHE_FILE ?? "test-results/e2e-auth-sessions.json",
);
const FIXTURES_FILE = path.resolve(
  process.env.E2E_AUTH_FIXTURES_FILE ?? "test-results/e2e-auth-fixtures.json",
);

export const ADMIN_EMAIL =
  process.env.E2E_ADMIN_EMAIL ?? "e2e-admin@example.test";
export const ADMIN_PASSWORD =
  process.env.E2E_ADMIN_PASSWORD ?? "e2e-admin-password";

export const EADS_POSITION = "EXECUTIVE_ACCOUNT_DEVELOPMENT_SPECIALIST";

type LoginCategory =
  | "CLIENT"
  | "MASTER_ADMIN"
  | "EXECUTIVE_ACCOUNT_DEVELOPMENT_SPECIALIST"
  | "IMPLEMENTATION_SPECIALIST"
  | "FRACTIONAL_VP"
  | "REGIONAL_SALES_MANAGER"
  | "OFFICE_MANAGER";

export type AuthProfile = {
  id: string;
  name: string;
  email: string;
  role: string;
  position?: string | null;
  isActive?: boolean;
};

type ClientAccessRequest = {
  id: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  account: {
    id: string;
    name: string;
    email: string;
    emailVerifiedAt: string | null;
    isActive: boolean;
  };
};

type AuthCookies = Awaited<ReturnType<APIRequestContext["cookies"]>>;

export type AuthSession = {
  cookies: AuthCookies;
  profile: AuthProfile;
};

type Envelope<T> = {
  status?: boolean;
  statusCode?: number;
  data?: T;
  message?: string | string[];
};

type AuthFixtures = {
  clientEmail?: string;
  repEmail?: string;
};

function errorMessage(body: Envelope<unknown> | null, response: APIResponse) {
  if (Array.isArray(body?.message)) return body.message.join(", ");
  if (typeof body?.message === "string") return body.message;
  return `API request failed with ${response.status()}`;
}

/** Unwraps the backend's standard `{ status, data }` response envelope. */
export async function apiCall<T>(
  context: APIRequestContext,
  pathname: string,
  options: {
    method?: "GET" | "POST" | "PATCH" | "DELETE";
    data?: unknown;
    allowError?: boolean;
  } = {},
): Promise<{ response: APIResponse; data: T }> {
  const response = await context.fetch(pathname, {
    method: options.method ?? "GET",
    data: options.data,
  });
  const text = await response.text();
  let body: Envelope<T> | null = null;
  if (text) {
    try {
      body = JSON.parse(text) as Envelope<T>;
    } catch {
      throw new Error(
        `Expected JSON from ${pathname}, received: ${text.slice(0, 200)}`,
      );
    }
  }

  if (!response.ok() || body?.status === false) {
    if (options.allowError) {
      return { response, data: (body?.data ?? body ?? null) as T };
    }
    throw new Error(errorMessage(body as Envelope<unknown> | null, response));
  }

  return { response, data: (body?.data ?? body ?? null) as T };
}

function writeJson(file: string, value: unknown) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(value, null, 2), "utf8");
}

function readSessionCache(): Record<string, AuthSession> {
  try {
    return JSON.parse(fs.readFileSync(SESSION_CACHE_FILE, "utf8")) as Record<
      string,
      AuthSession
    >;
  } catch {
    return {};
  }
}

function readFixtures(): AuthFixtures {
  try {
    return JSON.parse(fs.readFileSync(FIXTURES_FILE, "utf8")) as AuthFixtures;
  } catch {
    return {};
  }
}

function sessionIsUsable(session: AuthSession | undefined) {
  if (!session) return false;
  const nowSeconds = Date.now() / 1000;
  const access = session.cookies.find(
    (cookie) => cookie.name === "north_admin_access_token",
  );
  const refresh = session.cookies.find(
    (cookie) => cookie.name === "north_admin_refresh_token",
  );
  return Boolean(
    access &&
    refresh &&
    access.expires > nowSeconds + 30 &&
    refresh.expires > nowSeconds + 30,
  );
}

function createApiContext() {
  return playwrightRequest.newContext({
    baseURL: API_URL,
    // The backend rejects cookie-authenticated writes without an allowed Origin.
    extraHTTPHeaders: { Origin: FRONTEND_URL },
  });
}

/**
 * Cookie expiry alone is not enough: backend sessions can be revoked or
 * rotated. Re-check `/auth/me`, and let `getAuthSession` re-login when needed.
 */
async function sessionIsAuthenticated(session: AuthSession | undefined) {
  if (!sessionIsUsable(session)) return false;
  const context = await createApiContext();
  try {
    await context.addCookies(session!.cookies);
    const response = await context.fetch("/api/v1/auth/me");
    return response.status() === 200;
  } finally {
    await context.dispose();
  }
}

/** An API request context carrying a cached login session's cookies. */
export async function createAuthenticatedApiContext(session: AuthSession) {
  const context = await createApiContext();
  await context.addCookies(session.cookies);
  return context;
}

/**
 * Reuses one real login per account for the whole Playwright run. Browser
 * projects still exercise the UI login path in E-AU-01; the cached sessions
 * prevent the backend's 5/min login throttle from making the suite flaky.
 */
export async function getAuthSession(
  key: string,
  credentials: {
    email: string;
    password: string;
    category: LoginCategory;
  },
): Promise<AuthSession> {
  const cache = readSessionCache();
  if (await sessionIsAuthenticated(cache[key])) return cache[key];

  const context = await createApiContext();
  try {
    const { data } = await apiCall<{ admin: AuthProfile }>(
      context,
      "/api/v1/auth/login",
      {
        method: "POST",
        data: credentials,
      },
    );
    const session: AuthSession = {
      // The refresh cookie is scoped to /api/v1/auth, so query that path to
      // capture both auth cookies for reuse in fresh API/browser contexts.
      cookies: await context.cookies(`${API_URL}/api/v1/auth`),
      profile: data.admin,
    };
    cache[key] = session;
    writeJson(SESSION_CACHE_FILE, cache);
    return session;
  } finally {
    await context.dispose();
  }
}

export async function withAdminApi<T>(
  run: (context: APIRequestContext, admin: AuthProfile) => Promise<T>,
): Promise<T> {
  const session = await getAuthSession("super-admin", {
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
    category: "MASTER_ADMIN",
  });
  const context = await createApiContext();
  try {
    await context.addCookies(session.cookies);
    return await run(context, session.profile);
  } finally {
    await context.dispose();
  }
}

/** Copies API cookies plus the session profile into a browser context. */
export async function applySessionToBrowser(
  context: BrowserContext,
  session: AuthSession,
) {
  await context.addCookies(session.cookies);
  await context.addInitScript(
    ({ key, value }) => {
      window.sessionStorage.setItem(key, value);
    },
    {
      key: "north_admin_profile",
      value: JSON.stringify(session.profile),
    },
  );
}

export function uniqueEmail(prefix: string) {
  return `${prefix}-${Date.now()}-${randomUUID().slice(0, 8)}@example.test`;
}

/** One approved client per Playwright run, shared by all browser projects. */
export async function ensureApprovedClient() {
  const fixtures = readFixtures();
  if (fixtures.clientEmail) return fixtures.clientEmail;

  const email = uniqueEmail("e-au-02-client");
  await createApprovedClient({
    name: "Role Client",
    email,
    password: process.env.E2E_PASSWORD ?? "E2ePassw0rd!",
  });
  fixtures.clientEmail = email;
  writeJson(FIXTURES_FILE, fixtures);
  return email;
}

/** One EADS rep per Playwright run, shared by all browser projects. */
export async function ensureEadsRepresentative() {
  const fixtures = readFixtures();
  if (fixtures.repEmail) return fixtures.repEmail;

  const email = uniqueEmail("e-au-02-rep");
  await createEadsRepresentative({
    name: "Role Rep",
    email,
    password: process.env.E2E_PASSWORD ?? "E2ePassw0rd!",
  });
  fixtures.repEmail = email;
  writeJson(FIXTURES_FILE, fixtures);
  return email;
}

export function createApprovedClient(input: {
  name: string;
  email: string;
  password: string;
}) {
  return withAdminApi(async (context) => {
    const { data } = await apiCall<{ id: string; email: string }>(
      context,
      "/api/v1/auth/admin/clients",
      { method: "POST", data: input },
    );
    return data;
  });
}

export function createEadsRepresentative(input: {
  name: string;
  email: string;
  password: string;
}) {
  return withAdminApi(async (context) => {
    const { data } = await apiCall<{ id: string; email: string }>(
      context,
      "/api/v1/auth/admin/representatives",
      {
        method: "POST",
        data: { ...input, position: EADS_POSITION },
      },
    );
    return data;
  });
}

export async function approveClientSignup(email: string) {
  return withAdminApi(async (context) => {
    const { data: requests } = await apiCall<ClientAccessRequest[]>(
      context,
      "/api/v1/auth/admin/client-access-requests",
    );
    const pending = requests.find((item) => item.account.email === email);
    if (!pending) throw new Error(`No client access request for ${email}`);
    await apiCall(
      context,
      `/api/v1/auth/admin/client-access-requests/${encodeURIComponent(pending.id)}/decision`,
      { method: "POST", data: { decision: "APPROVE" } },
    );
    return pending;
  });
}

export async function countClientAccessRequests() {
  return withAdminApi(async (context) => {
    const { data } = await apiCall<ClientAccessRequest[]>(
      context,
      "/api/v1/auth/admin/client-access-requests",
    );
    return data.length;
  });
}
