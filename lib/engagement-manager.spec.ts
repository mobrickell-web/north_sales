import { afterEach, describe, expect, it, vi } from "vitest";

import {
  getClientEngagement,
  listManageableClients,
  saveClientEngagement,
  type SaveEngagementPayload,
} from "./engagement-manager";
import { jsonEnvelope } from "../test/helpers/fetch";

const payload: SaveEngagementPayload = {
  companyName: "Acme",
  startDate: "2026-01-01",
  endDate: "2026-12-31",
  durationDays: 365,
  reviewStatus: "APPROVED",
  reviewNote: "Ready",
  reviewedAt: "2026-11-01T00:00:00.000Z",
  steps: [
    {
      step: "Assess",
      question: "Where are we?",
      focus: "Baseline",
      priority: "High",
      ownerName: "Owner",
      status: "In progress",
      updatedAt: "2026-11-01T00:00:00.000Z",
    },
  ],
};

describe("engagement manager API client", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // S-EN-04
  it("uses the manager base path for list, detail and save", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockImplementation(async () => jsonEnvelope({ id: "ok" }));
    vi.stubGlobal("fetch", fetchMock);

    await listManageableClients();
    await getClientEngagement("client/1");
    await saveClientEngagement("client/1", payload);

    expect(
      fetchMock.mock.calls.map(([url, init]) => ({
        path: String(url).replace(/^.*(?=\/api\/v1)/, ""),
        method: init?.method,
        body:
          typeof init?.body === "string"
            ? (JSON.parse(init.body) as unknown)
            : undefined,
      })),
    ).toEqual([
      {
        path: "/api/v1/engagement/manage/clients",
        method: undefined,
        body: undefined,
      },
      {
        path: "/api/v1/engagement/manage/clients/client%2F1",
        method: undefined,
        body: undefined,
      },
      {
        path: "/api/v1/engagement/manage/clients/client%2F1",
        method: "PATCH",
        body: payload,
      },
    ]);
  });
});
