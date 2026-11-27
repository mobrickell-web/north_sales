import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  cookie: "session=abc" as string | null,
}));

vi.mock("next/headers", () => ({
  headers: async () => ({
    get: (name: string) => (name === "cookie" ? mocks.cookie : null),
  }),
}));

import { getClientDashboard } from "./client-dashboard";
import { errorEnvelope, jsonEnvelope } from "../test/helpers/fetch";

const rawDashboard = {
  clientId: "client/1",
  companyName: "Acme",
  isProspect: false,
  engagement: {
    configured: true,
    companyName: "Acme",
    startDate: "2026-01-01",
    endDate: "2026-12-31",
    durationDays: 365,
    durationLabel: "One year",
    currentDay: 100,
    elapsedPercent: 27,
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
      { step: "", question: "Ignored", focus: "None", status: "Bad" },
    ],
  },
  kpisImproving: 1,
  targetsReached: 2,
  openActions: 3,
  assessment: {
    instanceId: null,
    assessmentId: "assessment-1",
    assessmentTitle: "Sales Alignment",
    assessmentSlug: "sales-alignment",
    status: "NOT_STARTED",
    submittedAt: null,
    result: null,
  },
  assessments: [
    {
      instanceId: "instance-1",
      assessmentId: "assessment-1",
      assessmentTitle: "Sales Alignment",
      assessmentSlug: "sales-alignment",
      status: "COMPLETED",
      submittedAt: "2026-10-01T00:00:00.000Z",
      overallScore: 70,
    },
    { instanceId: "bad" },
  ],
  baselines: [
    {
      id: "baseline-1",
      metricKey: "quota",
      label: "Quota",
      value: 80,
      unit: "%",
      measuredAt: "2026-01-01",
      source: null,
      area: "sales-performance",
    },
    { id: 1 },
  ],
  improvements: [
    {
      id: "improvement-1",
      title: "Weekly review",
      description: null,
      ownerName: "Owner",
      ownerSide: "CLIENT",
      status: "IN_PROGRESS",
      targetDate: null,
      agreedAt: null,
      area: "sales-performance",
    },
  ],
  kpis: [
    {
      id: "kpi-1",
      metricKey: "pipeline",
      value: 40,
      measuredAt: "2026-11-01",
      target: 60,
      area: "sales-systems",
    },
  ],
  milestones: [
    {
      id: "milestone-1",
      title: "Kickoff",
      startDate: "2026-01-01",
      dueDate: null,
      ownerName: "Owner",
      ownerSide: "CLIENT",
      status: "COMPLETED",
      area: "sales-leadership",
    },
  ],
  salesAreas: [
    {
      id: "sales-performance",
      title: "Sales Performance",
      baselines: [],
      milestones: [],
      actions: [],
      kpis: [
        {
          metricKey: "quota",
          latest: {
            id: "area-kpi-1",
            metricKey: "quota",
            value: 80,
            measuredAt: "2026-11-01",
            target: 90,
            area: "sales-performance",
          },
          previous: null,
          targetReached: false,
          improving: true,
        },
      ],
      implementationCount: 1,
      openActions: 0,
      kpiCount: 1,
      targetsReached: 0,
    },
    {
      id: "sales-systems",
      title: "Sales Systems",
      baselines: [],
      milestones: [],
      actions: [],
      kpis: [],
      implementationCount: 0,
      openActions: 0,
      kpiCount: 0,
      targetsReached: 0,
    },
    { id: "invalid-area", title: "Ignored" },
  ],
  reports: [
    {
      id: "report-1",
      title: "Q4 report",
      type: "QUARTERLY",
      period: "2026-Q4",
      publishedAt: "2026-11-01T00:00:00.000Z",
      summary: "Summary",
      originalFileName: "q4.pdf",
      contentType: "application/pdf",
      canDownload: true,
    },
    {
      id: "report-2",
      title: "Draft report",
      type: "OTHER",
      period: "2026-Q3",
      publishedAt: null,
      summary: null,
      originalFileName: null,
      contentType: null,
      canDownload: false,
    },
    { id: 1, title: "Ignored", period: "2026" },
  ],
};

describe("client dashboard API client", () => {
  beforeEach(() => {
    mocks.cookie = "session=abc";
  });

  afterEach(() => {
    mocks.cookie = null;
    vi.unstubAllGlobals();
  });

  // S-EN-03
  it("forwards cookies and normalizes grouped dashboard data", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonEnvelope(rawDashboard));
    vi.stubGlobal("fetch", fetchMock);

    const result = await getClientDashboard("client/1");
    if (!result.ok) throw new Error(result.message);

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining(
        "/api/v1/engagement/manage/clients/client%2F1/dashboard",
      ),
      { headers: { cookie: "session=abc" }, cache: "no-store" },
    );
    expect(result.data.clientId).toBe("client/1");
    expect(result.data.salesAreas.map((area) => area.id)).toEqual([
      "sales-performance",
      "sales-systems",
    ]);
    expect(result.data.salesAreas[0].kpis[0].metricKey).toBe("quota");
    expect(result.data.baselines).toHaveLength(1);
    expect(result.data.improvements).toHaveLength(1);
    expect(result.data.engagement.steps).toHaveLength(1);
    expect(result.data.assessments).toHaveLength(1);
    expect(result.data.assessment).toMatchObject({
      instanceId: null,
      status: "NOT_STARTED",
      result: null,
    });
    expect(
      result.data.reports.map((report) => ({
        id: report.id,
        publishedAt: report.publishedAt,
        canDownload: report.canDownload,
      })),
    ).toEqual([
      {
        id: "report-1",
        publishedAt: "2026-11-01T00:00:00.000Z",
        canDownload: true,
      },
      { id: "report-2", publishedAt: null, canDownload: false },
    ]);
  });

  // S-EN-03
  it("returns an expiry message without fetching when no cookie exists", async () => {
    mocks.cookie = null;
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", fetchMock);

    await expect(getClientDashboard()).resolves.toEqual({
      ok: false,
      message: "Your session has expired. Please sign in again.",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  // S-EN-03
  it("uses the client endpoint and returns friendly failures", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(errorEnvelope("Unauthorized", 401))
      .mockResolvedValueOnce(errorEnvelope("Forbidden", 403))
      .mockResolvedValueOnce(errorEnvelope("Down", 500))
      .mockResolvedValueOnce(jsonEnvelope("not-a-dashboard"))
      .mockRejectedValueOnce(new Error("offline"));
    vi.stubGlobal("fetch", fetchMock);

    const messages = [
      "Your session has expired. Please sign in again.",
      "Your session has expired. Please sign in again.",
      "Could not load your dashboard (HTTP 500).",
      "The dashboard service returned an unexpected response.",
      "Could not reach the dashboard service. Please try again.",
    ];
    for (const message of messages) {
      await expect(getClientDashboard()).resolves.toEqual({
        ok: false,
        message,
      });
    }
    expect(fetchMock).toHaveBeenCalledTimes(5);
    expect(String(fetchMock.mock.calls[0][0])).toContain(
      "/api/v1/client/dashboard",
    );
  });
});
