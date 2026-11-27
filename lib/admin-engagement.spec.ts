import { afterEach, describe, expect, it, vi } from "vitest";

import {
  createBaseline,
  createImprovement,
  createKpi,
  createMilestone,
  deleteBaseline,
  deleteImprovement,
  deleteKpi,
  deleteMilestone,
  deleteReport,
  listBaselines,
  listImprovements,
  listKpis,
  listMilestones,
  listReports,
  publishReport,
  updateBaseline,
  updateImprovement,
  updateKpi,
  updateMilestone,
  updateReport,
  uploadReport,
} from "./admin-engagement";
import { jsonEnvelope } from "../test/helpers/fetch";

describe("admin engagement API client", () => {
  function mockApi() {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockImplementation(async () => jsonEnvelope({ id: "ok" }));
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  function summary(init?: RequestInit) {
    return {
      method: init?.method,
      body:
        typeof init?.body === "string"
          ? (JSON.parse(init.body) as unknown)
          : undefined,
    };
  }

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // S-EN-01
  it("scopes baseline, improvement, KPI and milestone CRUD by client", async () => {
    const fetchMock = mockApi();
    const clientId = "client/1";

    await listBaselines(clientId);
    await createBaseline(clientId, {
      metricKey: "quota",
      label: "Quota",
      value: 80,
      measuredAt: "2026-11-01",
      area: "sales-performance",
    });
    await updateBaseline(clientId, "baseline/1", { value: 90 });
    await deleteBaseline(clientId, "baseline/1");

    await listImprovements(clientId);
    await createImprovement(clientId, { title: "Weekly review" });
    await updateImprovement(clientId, "improvement/1", { status: "DONE" });
    await deleteImprovement(clientId, "improvement/1");

    await listKpis(clientId);
    await createKpi(clientId, {
      metricKey: "pipeline",
      value: 40,
      measuredAt: "2026-11-01",
    });
    await updateKpi(clientId, "kpi/1", { target: 60 });
    await deleteKpi(clientId, "kpi/1");

    await listMilestones(clientId);
    await createMilestone(clientId, { title: "Kickoff" });
    await updateMilestone(clientId, "milestone/1", { status: "COMPLETED" });
    await deleteMilestone(clientId, "milestone/1");

    expect(
      fetchMock.mock.calls.map(([url, init]) => ({
        path: String(url).replace(/^.*(?=\/api\/v1)/, ""),
        ...summary(init),
      })),
    ).toEqual([
      {
        path: "/api/v1/admin/clients/client%2F1/baselines",
        method: undefined,
        body: undefined,
      },
      {
        path: "/api/v1/admin/clients/client%2F1/baselines",
        method: "POST",
        body: {
          metricKey: "quota",
          label: "Quota",
          value: 80,
          measuredAt: "2026-11-01",
          area: "sales-performance",
        },
      },
      {
        path: "/api/v1/admin/clients/client%2F1/baselines/baseline/1",
        method: "PATCH",
        body: { value: 90 },
      },
      {
        path: "/api/v1/admin/clients/client%2F1/baselines/baseline/1",
        method: "DELETE",
        body: undefined,
      },
      {
        path: "/api/v1/admin/clients/client%2F1/improvements",
        method: undefined,
        body: undefined,
      },
      {
        path: "/api/v1/admin/clients/client%2F1/improvements",
        method: "POST",
        body: { title: "Weekly review" },
      },
      {
        path: "/api/v1/admin/clients/client%2F1/improvements/improvement/1",
        method: "PATCH",
        body: { status: "DONE" },
      },
      {
        path: "/api/v1/admin/clients/client%2F1/improvements/improvement/1",
        method: "DELETE",
        body: undefined,
      },
      {
        path: "/api/v1/admin/clients/client%2F1/kpis",
        method: undefined,
        body: undefined,
      },
      {
        path: "/api/v1/admin/clients/client%2F1/kpis",
        method: "POST",
        body: {
          metricKey: "pipeline",
          value: 40,
          measuredAt: "2026-11-01",
        },
      },
      {
        path: "/api/v1/admin/clients/client%2F1/kpis/kpi/1",
        method: "PATCH",
        body: { target: 60 },
      },
      {
        path: "/api/v1/admin/clients/client%2F1/kpis/kpi/1",
        method: "DELETE",
        body: undefined,
      },
      {
        path: "/api/v1/admin/clients/client%2F1/milestones",
        method: undefined,
        body: undefined,
      },
      {
        path: "/api/v1/admin/clients/client%2F1/milestones",
        method: "POST",
        body: { title: "Kickoff" },
      },
      {
        path: "/api/v1/admin/clients/client%2F1/milestones/milestone/1",
        method: "PATCH",
        body: { status: "COMPLETED" },
      },
      {
        path: "/api/v1/admin/clients/client%2F1/milestones/milestone/1",
        method: "DELETE",
        body: undefined,
      },
    ]);
  });

  // S-EN-02
  it("uploads report files as FormData and scopes report updates by client", async () => {
    const fetchMock = mockApi();
    const file = new File(["report"], "report.pdf", {
      type: "application/pdf",
    });

    await uploadReport("client/1", {
      title: "Q4 report",
      type: "QUARTERLY",
      period: "2026-Q4",
      summary: "Summary",
      file,
    });
    await listReports("client/1");
    await updateReport("client/1", "report/1", { title: "Renamed" });
    await publishReport("report/1");
    await deleteReport("client/1", "report/1");

    const [uploadUrl, uploadInit] = fetchMock.mock.calls[0];
    expect(String(uploadUrl)).toContain(
      "/api/v1/admin/clients/client%2F1/reports/upload",
    );
    expect(uploadInit?.method).toBe("POST");
    expect(uploadInit?.credentials).toBe("include");
    const form = uploadInit?.body;
    expect(form).toBeInstanceOf(FormData);
    const formData = form as FormData;
    expect(formData.get("title")).toBe("Q4 report");
    expect(formData.get("type")).toBe("QUARTERLY");
    expect(formData.get("period")).toBe("2026-Q4");
    expect(formData.get("summary")).toBe("Summary");
    expect(formData.get("file")).toBe(file);

    expect(
      fetchMock.mock.calls.slice(1).map(([url, init]) => ({
        path: String(url).replace(/^.*(?=\/api\/v1)/, ""),
        ...summary(init),
      })),
    ).toEqual([
      {
        path: "/api/v1/admin/clients/client%2F1/reports",
        method: undefined,
        body: undefined,
      },
      {
        path: "/api/v1/admin/clients/client%2F1/reports/report/1",
        method: "PATCH",
        body: { title: "Renamed" },
      },
      {
        path: "/api/v1/admin/reports/report%2F1/publish",
        method: "POST",
        body: undefined,
      },
      {
        path: "/api/v1/admin/clients/client%2F1/reports/report/1",
        method: "DELETE",
        body: undefined,
      },
    ]);
  });
});
