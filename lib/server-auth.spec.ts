import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  cookie: null as string | null,
  redirect: vi.fn((path: string) => {
    throw new Error(`NEXT_REDIRECT:${path}`);
  }),
}));

vi.mock("next/headers", () => ({
  headers: async () => ({
    get: (name: string) => (name === "cookie" ? mocks.cookie : null),
  }),
}));

vi.mock("next/navigation", () => ({
  redirect: (path: string) => mocks.redirect(path),
}));

import {
  ACCOUNT_EXECUTIVE,
  EADS_POSITION,
  ServerApiError,
  getAccountHomePath,
  getServerAccount,
  isEads,
  requireAccount,
  requireAssessmentAccess,
  requireClient,
  requireRepresentative,
  requireSuperAdmin,
  serverApiFetch,
} from "./server-auth";

type AccountFixture = {
  id: string;
  name: string;
  email: string;
  role: string;
  position: string | null;
};

function account(role: string, position: string | null = null): AccountFixture {
  return {
    id: `account-${role}`,
    name: `Test ${role}`,
    email: `${role.toLowerCase()}@example.test`,
    role,
    position,
  };
}

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function stubAccountFetch(value: AccountFixture | "unauthorized") {
  const fetchMock = vi
    .fn()
    .mockResolvedValue(
      value === "unauthorized"
        ? response({ status: false, message: "Unauthorized" }, 401)
        : response({ status: true, data: value, meta: {} }),
    );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("server auth helpers", () => {
  beforeEach(() => {
    mocks.cookie = "session=abc";
    mocks.redirect.mockClear();
  });

  afterEach(() => {
    mocks.cookie = null;
    mocks.redirect.mockClear();
    vi.unstubAllGlobals();
  });

  // U-SV-01 (account resolution; also covers the U-EN-02 cases)
  it("returns a normalized account from an envelope", async () => {
    const fetchMock = stubAccountFetch(account("USER"));

    await expect(getServerAccount()).resolves.toEqual(account("USER"));
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/api/v1/auth/me"),
      expect.objectContaining({
        headers: { cookie: "session=abc" },
        cache: "no-store",
      }),
    );
  });

  // U-SV-01
  it("returns null without a cookie and never fetches", async () => {
    mocks.cookie = null;
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(getServerAccount()).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  // U-SV-01
  it("returns null for error statuses and malformed bodies without throwing", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(response({ message: "no" }, 401))
      .mockResolvedValueOnce(response({ message: "no" }, 403))
      .mockResolvedValueOnce(response({ message: "no" }, 500))
      .mockResolvedValueOnce(response({ status: true, data: { id: 1 } }))
      .mockResolvedValueOnce(response(JSON.stringify("not-an-account")));
    vi.stubGlobal("fetch", fetchMock);

    for (let i = 0; i < 5; i += 1) {
      await expect(getServerAccount()).resolves.toBeNull();
    }
  });

  // U-SV-01
  it("throws ServerApiError(401) when serverApiFetch has no cookie", async () => {
    mocks.cookie = null;
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(serverApiFetch("/api/v1/test")).rejects.toMatchObject({
      name: "ServerApiError",
      status: 401,
      message: "You are not signed in.",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  // U-SV-01
  it("preserves status and joined array messages on server API errors", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(response({ message: ["Bad", "Request"] }, 400));
    vi.stubGlobal("fetch", fetchMock);

    await expect(serverApiFetch("/api/v1/test")).rejects.toMatchObject({
      name: "ServerApiError",
      status: 400,
      message: "Bad, Request",
    });
  });

  // U-SV-01
  it("unwraps an enveloped server API success", async () => {
    const payload = { ok: true };
    const fetchMock = vi
      .fn()
      .mockResolvedValue(response({ status: true, data: payload, meta: {} }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(serverApiFetch("/api/v1/test")).resolves.toEqual(payload);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/api/v1/test"),
      expect.objectContaining({
        headers: { cookie: "session=abc" },
        cache: "no-store",
      }),
    );
  });

  // S-EN-04
  it("forwards the incoming cookie to server-side engagement reads", async () => {
    mocks.cookie = "session=engagement";
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        response({ status: true, data: { clientId: "client-1" } }),
      );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      serverApiFetch("/api/v1/engagement/manage/clients/client-1"),
    ).resolves.toEqual({ clientId: "client-1" });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/api/v1/engagement/manage/clients/client-1"),
      { headers: { cookie: "session=engagement" }, cache: "no-store" },
    );
  });

  // U-SV-02
  it("redirects anonymous callers and denies unknown roles", async () => {
    mocks.cookie = null;
    await expect(requireAccount()).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(mocks.redirect).toHaveBeenCalledWith("/login");

    mocks.redirect.mockClear();
    mocks.cookie = "session=abc";
    stubAccountFetch(account("GUEST"));
    await expect(requireAssessmentAccess()).rejects.toThrow(
      "NEXT_REDIRECT:/login",
    );
    expect(mocks.redirect).toHaveBeenCalledWith("/login");
  });

  // U-SV-02
  it("allows client, staff and admin roles for assessment access", async () => {
    for (const role of ["USER", "SALES_REPRESENTATIVE", "SUPER_ADMIN"]) {
      mocks.redirect.mockClear();
      stubAccountFetch(account(role));

      await expect(requireAssessmentAccess()).resolves.toMatchObject({
        role,
      });
      expect(mocks.redirect).not.toHaveBeenCalled();
    }
  });

  // U-SV-03
  it("redirects the wrong roles away from representative pages", async () => {
    stubAccountFetch(account("USER"));
    await expect(requireRepresentative()).rejects.toThrow(
      "NEXT_REDIRECT:/dashboard",
    );

    mocks.redirect.mockClear();
    stubAccountFetch(account("GUEST"));
    await expect(requireRepresentative()).rejects.toThrow(
      "NEXT_REDIRECT:/login",
    );

    mocks.redirect.mockClear();
    stubAccountFetch(account("SUPER_ADMIN"));
    await expect(requireRepresentative()).resolves.toMatchObject({
      role: "SUPER_ADMIN",
    });

    mocks.redirect.mockClear();
    stubAccountFetch(account("SALES_REPRESENTATIVE", EADS_POSITION));
    await expect(requireRepresentative()).resolves.toMatchObject({
      position: EADS_POSITION,
    });
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  // U-SV-03
  it("redirects the wrong roles away from super-admin pages", async () => {
    stubAccountFetch(account("USER"));
    await expect(requireSuperAdmin()).rejects.toThrow(
      "NEXT_REDIRECT:/dashboard",
    );

    mocks.redirect.mockClear();
    stubAccountFetch(account("SALES_REPRESENTATIVE"));
    await expect(requireSuperAdmin()).rejects.toThrow("NEXT_REDIRECT:/");

    mocks.redirect.mockClear();
    stubAccountFetch(account("GUEST"));
    await expect(requireSuperAdmin()).rejects.toThrow("NEXT_REDIRECT:/login");

    mocks.redirect.mockClear();
    stubAccountFetch(account("SUPER_ADMIN"));
    await expect(requireSuperAdmin()).resolves.toMatchObject({
      role: "SUPER_ADMIN",
    });
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  // U-SV-03
  it("redirects the wrong roles away from client pages", async () => {
    stubAccountFetch(account("SALES_REPRESENTATIVE"));
    await expect(requireClient()).rejects.toThrow("NEXT_REDIRECT:/");

    mocks.redirect.mockClear();
    stubAccountFetch(account("SUPER_ADMIN"));
    await expect(requireClient()).rejects.toThrow("NEXT_REDIRECT:/dashboard");

    mocks.redirect.mockClear();
    stubAccountFetch(account("GUEST"));
    await expect(requireClient()).rejects.toThrow("NEXT_REDIRECT:/login");

    mocks.redirect.mockClear();
    stubAccountFetch(account("USER"));
    await expect(requireClient()).resolves.toMatchObject({ role: "USER" });
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  // U-SV-03
  it("keeps EADS role helpers and home paths in sync", () => {
    const eads = account("SALES_REPRESENTATIVE", EADS_POSITION);
    expect(isEads(eads)).toBe(true);
    expect(ACCOUNT_EXECUTIVE).toBe(EADS_POSITION);
    expect(getAccountHomePath(eads)).toBe("/leads");
    expect(getAccountHomePath(account("GUEST"))).toBe("/login");
  });

  // U-SV-01
  it("uses ServerApiError for all non-ok server responses", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(response({ message: "no" }, 503));
    vi.stubGlobal("fetch", fetchMock);

    await expect(serverApiFetch("/api/v1/test")).rejects.toBeInstanceOf(
      ServerApiError,
    );
  });
});
