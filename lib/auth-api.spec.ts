import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  ADMIN_ROLE,
  EADS_POSITION,
  STAFF_ROLE,
  AdminApiError,
  adminDownload,
  adminFetch,
  adminLogin,
  clearSession,
  convertProspectToClient,
  createClientAccount,
  createSalesRepresentative,
  decideClientAccessRequest,
  deactivateClientAccess,
  deactivateSalesRepresentative,
  getRoleHomePath,
  getSafeNextPath,
  getStoredAdmin,
  hasSession,
  isAccessPending,
  isEads,
  isForbidden,
  isRateLimited,
  isSuperAdmin,
  isUnauthorized,
  listClientAccessRequests,
  listSalesRepresentatives,
  refreshSession,
  requestClientSignup,
  requestPasswordReset,
  resendAuthCode,
  restoreClientAccess,
  restoreSalesRepresentative,
  storeSession,
  submitPasswordReset,
  validateAccountEmail,
  verifyAuthCode,
  type AdminSession,
} from "./auth-api";
import { getAccountHomePath } from "./server-auth";
import { dismissToast, getToasts, toastAuthFailure } from "./toast";
import {
  binaryResponse,
  errorEnvelope,
  jsonEnvelope as fetchJsonEnvelope,
  mockFetch,
} from "../test/helpers/fetch";

const admin = {
  id: "admin-1",
  name: "Test Admin",
  email: "admin@example.test",
  role: ADMIN_ROLE,
  position: null,
};

const session: AdminSession = {
  tokenType: "Bearer",
  expiresIn: 900,
  refreshExpiresIn: 3_600,
  admin,
};

function clearToasts() {
  for (const item of getToasts()) dismissToast(item.id);
}

function deferredResponse() {
  let resolve!: (response: Response) => void;
  const promise = new Promise<Response>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function jsonEnvelope(data: unknown, status = 200) {
  return new Response(
    JSON.stringify(
      status < 400
        ? { status: true, data, meta: {} }
        : { status: false, statusCode: status, message: "expired" },
    ),
    { status, headers: { "Content-Type": "application/json" } },
  );
}

describe("auth-api pure helpers", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    clearToasts();
  });

  afterEach(() => {
    window.sessionStorage.clear();
    clearToasts();
    vi.unstubAllGlobals();
  });

  // U-AU-01
  it("validates and normalizes account emails", () => {
    expect(validateAccountEmail("  User@Example.Test  ")).toBeNull();
    expect(validateAccountEmail("not-an-email")).toBe(
      "Enter a valid email address.",
    );
    expect(validateAccountEmail("")).toBe("Enter a valid email address.");
    expect(validateAccountEmail(" GOTOHELL@GMAIL.COM ")).toBe(
      "This email address is not allowed for account creation.",
    );
  });

  // U-AU-02
  it("resolves roles and home paths consistently", () => {
    expect(isSuperAdmin(admin)).toBe(true);
    expect(isSuperAdmin(null)).toBe(false);
    expect(
      isEads({ ...admin, role: STAFF_ROLE, position: EADS_POSITION }),
    ).toBe(true);
    expect(
      isEads({ ...admin, role: STAFF_ROLE, position: "OFFICE_MANAGER" }),
    ).toBe(false);

    expect(getRoleHomePath(ADMIN_ROLE)).toBe("/dashboard");
    expect(getRoleHomePath("USER")).toBe("/dashboard");
    expect(getRoleHomePath(STAFF_ROLE, EADS_POSITION)).toBe("/leads");
    expect(getRoleHomePath(STAFF_ROLE, "OFFICE_MANAGER")).toBe("/");
    expect(getRoleHomePath("GUEST")).toBe("/");

    expect(getAccountHomePath({ role: ADMIN_ROLE, position: null })).toBe(
      "/dashboard",
    );
    expect(getAccountHomePath({ role: "USER", position: null })).toBe(
      "/dashboard",
    );
    expect(
      getAccountHomePath({ role: STAFF_ROLE, position: EADS_POSITION }),
    ).toBe("/leads");
    expect(
      getAccountHomePath({ role: STAFF_ROLE, position: "OFFICE_MANAGER" }),
    ).toBe("/");
    expect(getAccountHomePath({ role: "GUEST", position: null })).toBe(
      "/login",
    );
  });

  // U-AU-03
  it("only allows same-origin on-behalf redirects", () => {
    expect(getSafeNextPath("/on-behalf/abc")).toBe("/on-behalf/abc");
    expect(getSafeNextPath("/dashboard")).toBeNull();
    expect(getSafeNextPath("https://evil.test")).toBeNull();
    expect(getSafeNextPath("//evil.test")).toBeNull();
    expect(getSafeNextPath(null)).toBeNull();
  });

  // U-AU-04
  it("classifies API and pending-approval errors", () => {
    const rateLimited = new AdminApiError(429, "Slow down");
    const unauthorized = new AdminApiError(401, "Incorrect email or password.");
    const forbidden = new AdminApiError(403, "Access denied");

    expect(isRateLimited(rateLimited)).toBe(true);
    expect(isUnauthorized(unauthorized)).toBe(true);
    expect(isForbidden(forbidden)).toBe(true);
    expect(isRateLimited(unauthorized)).toBe(false);
    expect(isUnauthorized(new Error("nope"))).toBe(false);
    expect(isAccessPending(new Error("pending Super Admin approval"))).toBe(
      true,
    );
    expect(isAccessPending(new Error("waiting for Super Admin"))).toBe(true);
    expect(isAccessPending(new Error("Something else"))).toBe(false);
    expect(isAccessPending("pending Super Admin approval")).toBe(false);
  });

  // U-AU-05
  it("stores only the profile and removes legacy token keys", () => {
    window.sessionStorage.setItem("north_admin_access_token", "access");
    window.sessionStorage.setItem("north_admin_refresh_token", "refresh");

    storeSession(session);

    expect(getStoredAdmin()).toEqual(admin);
    expect(hasSession()).toBe(true);
    expect(
      window.sessionStorage.getItem("north_admin_access_token"),
    ).toBeNull();
    expect(
      window.sessionStorage.getItem("north_admin_refresh_token"),
    ).toBeNull();

    window.sessionStorage.setItem("north_admin_profile", "{bad json");
    expect(getStoredAdmin()).toBeNull();

    clearSession();
    expect(hasSession()).toBe(false);
    expect(getStoredAdmin()).toBeNull();
  });

  // U-AU-06
  it("de-duplicates concurrent refreshes and shares one session", async () => {
    const pending = deferredResponse();
    const fetchMock = vi.fn(() => pending.promise);
    vi.stubGlobal("fetch", fetchMock);

    const first = refreshSession();
    const second = refreshSession();

    expect(fetchMock).toHaveBeenCalledTimes(1);

    pending.resolve(jsonEnvelope(session));
    const [firstSession, secondSession] = await Promise.all([first, second]);

    expect(firstSession).toEqual(session);
    expect(secondSession).toBe(firstSession);
    expect(getStoredAdmin()).toEqual(admin);
  });

  // U-AU-06
  it("clears the stored session when refresh fails", async () => {
    storeSession(session);
    const fetchMock = vi.fn().mockResolvedValue(jsonEnvelope(null, 401));
    vi.stubGlobal("fetch", fetchMock);

    await expect(refreshSession()).resolves.toBeNull();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(hasSession()).toBe(false);
  });

  // U-AU-07
  it("maps auth failures into toast tones and titles", () => {
    toastAuthFailure(new AdminApiError(429, "Too many attempts"));
    expect(getToasts().at(-1)).toMatchObject({
      tone: "info",
      title: "Please wait",
      message: "Too many attempts",
    });

    toastAuthFailure(new Error("Pending Super Admin approval"));
    expect(getToasts().at(-1)).toMatchObject({
      tone: "info",
      title: "Access pending",
      message: "Pending Super Admin approval",
    });

    toastAuthFailure(new Error("no approved client access"));
    expect(getToasts().at(-1)).toMatchObject({
      tone: "error",
      title: "Access denied",
      message: "no approved client access",
    });

    toastAuthFailure(new Error("Account is inactive"));
    expect(getToasts().at(-1)).toMatchObject({
      tone: "error",
      title: "Account inactive",
      message: "Account is inactive",
    });

    const error = new Error("Unexpected failure");
    error.stack = "secret stack trace";
    toastAuthFailure(error);
    const toast = getToasts().at(-1);
    expect(toast).toMatchObject({
      tone: "error",
      title: "Error",
      message: "Unexpected failure",
    });
    expect(JSON.stringify(toast)).not.toContain("secret stack trace");
  });
});

describe("auth-api HTTP integration", () => {
  function bodyOf(init?: RequestInit) {
    return JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
  }

  beforeEach(() => {
    window.sessionStorage.clear();
    clearToasts();
  });

  afterEach(() => {
    window.sessionStorage.clear();
    clearToasts();
    vi.unstubAllGlobals();
  });

  // S-AU-01
  it("logs in through the envelope with cookie auth and a trimmed email", async () => {
    const fetchMock = mockFetch(fetchJsonEnvelope(session));

    await expect(
      adminLogin("  Admin@Example.Test  ", "secret", "CLIENT"),
    ).resolves.toEqual(session);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/api/v1/auth/login"),
      expect.objectContaining({
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "Admin@Example.Test",
          password: "secret",
          category: "CLIENT",
        }),
      }),
    );
  });

  // S-AU-01
  it("remaps a generic 401 login failure to the credential message", async () => {
    mockFetch(errorEnvelope("Unauthorized", 401));

    await expect(
      adminLogin("admin@example.test", "wrong", "CLIENT"),
    ).rejects.toMatchObject({
      name: "AdminApiError",
      status: 401,
      message: "Incorrect email or password.",
    });
  });

  // S-AU-02
  it("keeps explicit 429 and auth-specific 401 messages", async () => {
    const fetchMock = mockFetch(
      errorEnvelope("Please slow down", 429),
      new Response(null, { status: 429 }),
      errorEnvelope("Account is inactive", 401),
      errorEnvelope("Account has no verified email", 401),
    );

    await expect(adminLogin("a@test", "pw", "CLIENT")).rejects.toMatchObject({
      status: 429,
      message: "Please slow down",
    });
    await expect(adminLogin("a@test", "pw", "CLIENT")).rejects.toMatchObject({
      status: 429,
      message: "Too many attempts. Please wait a minute and try again.",
    });
    await expect(adminLogin("a@test", "pw", "CLIENT")).rejects.toMatchObject({
      status: 401,
      message: "Account is inactive",
    });
    await expect(adminLogin("a@test", "pw", "CLIENT")).rejects.toMatchObject({
      status: 401,
      message: "Account has no verified email",
    });
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  // S-AU-03
  it("retries a 401 once after refreshing and reuses the original request", async () => {
    const payload = { id: "lead-1" };
    const fetchMock = mockFetch(
      errorEnvelope("expired", 401),
      fetchJsonEnvelope(session),
      fetchJsonEnvelope(payload),
    );

    await expect(adminFetch("/api/v1/leads/lead-1")).resolves.toEqual(payload);

    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual([
      expect.stringContaining("/api/v1/leads/lead-1"),
      expect.stringContaining("/api/v1/auth/refresh"),
      expect.stringContaining("/api/v1/leads/lead-1"),
    ]);
    expect(getStoredAdmin()).toEqual(admin);
  });

  // S-AU-03
  it("clears the session and rethrows the original error when refresh fails", async () => {
    storeSession(session);
    const fetchMock = mockFetch(
      errorEnvelope("expired", 401),
      errorEnvelope("refresh rejected", 401),
    );

    await expect(adminFetch("/api/v1/test")).rejects.toMatchObject({
      name: "AdminApiError",
      status: 401,
      message: "expired",
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(hasSession()).toBe(false);
  });

  // S-AU-04
  it("returns a downloaded blob and parses its filename", async () => {
    const blob = new Blob(["company,status\n"], { type: "text/csv" });
    const fetchMock = mockFetch(binaryResponse(blob, "leads.csv"));

    await expect(adminDownload("/api/v1/leads/export")).resolves.toEqual({
      blob,
      filename: "leads.csv",
    });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/api/v1/leads/export"),
      expect.objectContaining({ credentials: "include" }),
    );
  });

  // S-AU-04
  it("refreshes and retries a 401 binary download", async () => {
    const blob = new Blob(["id\n"], { type: "text/csv" });
    const fetchMock = mockFetch(
      errorEnvelope("expired", 401),
      fetchJsonEnvelope(session),
      binaryResponse(blob, "leads-2026.csv"),
    );

    await expect(adminDownload("/api/v1/leads/export")).resolves.toMatchObject({
      blob,
      filename: "leads-2026.csv",
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  // S-AU-05
  it("posts signup, verification, resend and password reset payloads", async () => {
    const fetchMock = mockFetch(
      fetchJsonEnvelope({ message: "signed up" }),
      fetchJsonEnvelope({ verified: true, message: "verified" }),
      fetchJsonEnvelope({ message: "resent", retryAfterSeconds: 30 }),
      fetchJsonEnvelope({ message: "reset sent" }),
      fetchJsonEnvelope({ passwordUpdated: true }),
    );

    await requestClientSignup({
      name: "Client",
      email: "c@test",
      password: "pw",
    });
    await verifyAuthCode("c@test", "123456", "SIGNUP");
    await resendAuthCode("c@test", "PASSWORD_RESET");
    await requestPasswordReset("c@test");
    await submitPasswordReset("reset-token", "new-password");

    expect(
      fetchMock.mock.calls.map(([url, init]) => ({
        path: String(url).replace(/^.*(?=\/api\/v1)/, ""),
        method: init?.method,
        body: bodyOf(init),
      })),
    ).toEqual([
      {
        path: "/api/v1/auth/signup",
        method: "POST",
        body: { name: "Client", email: "c@test", password: "pw" },
      },
      {
        path: "/api/v1/auth/verify-code",
        method: "POST",
        body: { email: "c@test", code: "123456", purpose: "SIGNUP" },
      },
      {
        path: "/api/v1/auth/resend-code",
        method: "POST",
        body: { email: "c@test", purpose: "PASSWORD_RESET" },
      },
      {
        path: "/api/v1/auth/forgot-password",
        method: "POST",
        body: { email: "c@test" },
      },
      {
        path: "/api/v1/auth/update-password",
        method: "POST",
        body: { resetToken: "reset-token", newPassword: "new-password" },
      },
    ]);
  });

  // S-AU-06
  it("encodes IDs and unwraps client access-management responses", async () => {
    const fetchMock = mockFetch(
      fetchJsonEnvelope([]),
      fetchJsonEnvelope({ reviewed: true }),
      fetchJsonEnvelope({ reviewed: true }),
      fetchJsonEnvelope({ isActive: false }),
      fetchJsonEnvelope({ isActive: true }),
      fetchJsonEnvelope({ isProspect: false }),
    );

    await listClientAccessRequests();
    await decideClientAccessRequest("client/1", "APPROVE");
    await decideClientAccessRequest("client/1", "REJECT");
    await deactivateClientAccess("client/1", "paused");
    await restoreClientAccess("client/1");
    await convertProspectToClient("client/1");

    expect(
      fetchMock.mock.calls.map(([url, init]) => ({
        path: String(url).replace(/^.*(?=\/api\/v1)/, ""),
        method: init?.method,
        body: bodyOf(init),
      })),
    ).toEqual([
      {
        path: "/api/v1/auth/admin/client-access-requests",
        method: undefined,
        body: {},
      },
      {
        path: "/api/v1/auth/admin/client-access-requests/client%2F1/decision",
        method: "POST",
        body: { decision: "APPROVE" },
      },
      {
        path: "/api/v1/auth/admin/client-access-requests/client%2F1/decision",
        method: "POST",
        body: { decision: "REJECT" },
      },
      {
        path: "/api/v1/auth/admin/clients/client%2F1/access",
        method: "DELETE",
        body: { reason: "paused" },
      },
      {
        path: "/api/v1/auth/admin/clients/client%2F1/access/restore",
        method: "POST",
        body: {},
      },
      {
        path: "/api/v1/auth/admin/clients/client%2F1/convert-to-client",
        method: "POST",
        body: {},
      },
    ]);
  });

  // S-AU-06
  it("encodes representative IDs and unwraps rep-management responses", async () => {
    const rep = {
      id: "rep-1",
      name: "Rep",
      email: "rep@test",
      isActive: true,
      createdAt: "2026-01-01T00:00:00.000Z",
      position: null,
    };
    const fetchMock = mockFetch(
      fetchJsonEnvelope([]),
      fetchJsonEnvelope(rep),
      fetchJsonEnvelope({ id: "client-1" }),
      fetchJsonEnvelope({ deleted: true }),
      fetchJsonEnvelope({ isActive: true }),
    );

    await listSalesRepresentatives();
    await createSalesRepresentative({
      name: "Rep",
      email: "rep@test",
      password: "pw",
      position: "OFFICE_MANAGER",
    });
    await createClientAccount({
      name: "Client",
      email: "client@test",
      password: "pw",
    });
    await deactivateSalesRepresentative("rep/1", "inactive");
    await restoreSalesRepresentative("rep/1");

    expect(
      fetchMock.mock.calls.map(([url, init]) => ({
        path: String(url).replace(/^.*(?=\/api\/v1)/, ""),
        method: init?.method,
        body: bodyOf(init),
      })),
    ).toEqual([
      {
        path: "/api/v1/auth/admin/representatives",
        method: undefined,
        body: {},
      },
      {
        path: "/api/v1/auth/admin/representatives",
        method: "POST",
        body: {
          name: "Rep",
          email: "rep@test",
          password: "pw",
          position: "OFFICE_MANAGER",
        },
      },
      {
        path: "/api/v1/auth/admin/clients",
        method: "POST",
        body: { name: "Client", email: "client@test", password: "pw" },
      },
      {
        path: "/api/v1/auth/admin/representatives/rep%2F1",
        method: "DELETE",
        body: { reason: "inactive" },
      },
      {
        path: "/api/v1/auth/admin/representatives/rep%2F1/restore",
        method: "POST",
        body: {},
      },
    ]);
  });
});
