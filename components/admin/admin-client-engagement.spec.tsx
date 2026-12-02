import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type {
  AdminBaseline,
  AdminImprovement,
  AdminKpi,
  AdminMilestone,
  AdminReport,
} from "@/lib/admin-engagement";
import type { ClientAccessRequest } from "@/lib/auth-api";
import { renderTest } from "@/test/helpers/render";

import { AdminClientEngagement } from "./admin-client-engagement";

const mocks = vi.hoisted(() => ({
  searchParams: new URLSearchParams("clientId=client-1"),
  listClientAccessRequests: vi.fn(),
  listBaselines: vi.fn(),
  listImprovements: vi.fn(),
  listKpis: vi.fn(),
  listMilestones: vi.fn(),
  listReports: vi.fn(),
  createBaseline: vi.fn(),
  updateBaseline: vi.fn(),
  deleteBaseline: vi.fn(),
  createImprovement: vi.fn(),
  updateImprovement: vi.fn(),
  deleteImprovement: vi.fn(),
  createKpi: vi.fn(),
  updateKpi: vi.fn(),
  deleteKpi: vi.fn(),
  createMilestone: vi.fn(),
  updateMilestone: vi.fn(),
  deleteMilestone: vi.fn(),
  uploadReport: vi.fn(),
  updateReport: vi.fn(),
  publishReport: vi.fn(),
  deleteReport: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => mocks.searchParams,
}));

vi.mock("@/lib/auth-api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth-api")>();
  return {
    ...actual,
    listClientAccessRequests: mocks.listClientAccessRequests,
  };
});

vi.mock("@/lib/admin-engagement", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/admin-engagement")>();
  return {
    ...actual,
    listBaselines: mocks.listBaselines,
    listImprovements: mocks.listImprovements,
    listKpis: mocks.listKpis,
    listMilestones: mocks.listMilestones,
    listReports: mocks.listReports,
    createBaseline: mocks.createBaseline,
    updateBaseline: mocks.updateBaseline,
    deleteBaseline: mocks.deleteBaseline,
    createImprovement: mocks.createImprovement,
    updateImprovement: mocks.updateImprovement,
    deleteImprovement: mocks.deleteImprovement,
    createKpi: mocks.createKpi,
    updateKpi: mocks.updateKpi,
    deleteKpi: mocks.deleteKpi,
    createMilestone: mocks.createMilestone,
    updateMilestone: mocks.updateMilestone,
    deleteMilestone: mocks.deleteMilestone,
    uploadReport: mocks.uploadReport,
    updateReport: mocks.updateReport,
    publishReport: mocks.publishReport,
    deleteReport: mocks.deleteReport,
  };
});

const baseline: AdminBaseline = {
  id: "baseline-1",
  clientId: "client-1",
  metricKey: "win_rate",
  label: "Win rate",
  value: 40,
  unit: "%",
  measuredAt: "2030-01-02T12:00:00.000Z",
  source: "CRM",
  area: "sales-systems",
};

const createdBaseline: AdminBaseline = {
  ...baseline,
  id: "baseline-2",
  label: "Forecast accuracy",
  value: 42,
  area: "sales-performance",
};

const approvedClient: ClientAccessRequest = {
  id: "request-1",
  status: "APPROVED",
  requestedAt: "2030-01-01T12:00:00.000Z",
  account: {
    id: "client-1",
    name: "Acme Client",
    email: "client@acme.test",
    emailVerifiedAt: "2030-01-01T12:00:00.000Z",
    isActive: true,
    createdAt: "2030-01-01T12:00:00.000Z",
  },
};

async function renderManager() {
  const view = renderTest(<AdminClientEngagement />);
  expect(
    await screen.findByText(/Editing engagement data for/),
  ).toBeInTheDocument();
  expect(await screen.findByText("Win rate")).toBeInTheDocument();
  return view;
}

describe("AdminClientEngagement", () => {
  beforeEach(() => {
    mocks.searchParams = new URLSearchParams("clientId=client-1");
    mocks.listClientAccessRequests.mockResolvedValue([approvedClient]);
    mocks.listBaselines.mockResolvedValue([baseline]);
    mocks.listImprovements.mockResolvedValue([] as AdminImprovement[]);
    mocks.listKpis.mockResolvedValue([] as AdminKpi[]);
    mocks.listMilestones.mockResolvedValue([] as AdminMilestone[]);
    mocks.listReports.mockResolvedValue([] as AdminReport[]);
    mocks.createBaseline.mockResolvedValue(createdBaseline);
    mocks.updateBaseline.mockResolvedValue({
      ...baseline,
      area: "sales-performance",
    });
    mocks.deleteBaseline.mockResolvedValue({ success: true, id: baseline.id });
  });

  // C-EN-01
  it("creates a baseline for the selected client with normalized fields", async () => {
    const user = userEvent.setup();
    const { container } = await renderManager();

    await user.type(screen.getByLabelText("Metric key"), "forecast_accuracy");
    await user.type(screen.getByLabelText("Label"), "Forecast accuracy");
    await user.type(screen.getByLabelText("Value"), "42");
    await user.type(screen.getByLabelText("Unit"), "%");
    fireEvent.change(screen.getByLabelText("Measured at"), {
      target: { value: "2030-01-02" },
    });
    await user.type(screen.getByLabelText("Source"), "CRM");
    await user.selectOptions(
      container.querySelector("#new-baseline-area") as HTMLSelectElement,
      "sales-performance",
    );
    await user.click(screen.getByRole("button", { name: "Save baseline" }));

    expect(await screen.findByText("Forecast accuracy")).toBeInTheDocument();
    await waitFor(() => {
      expect(mocks.createBaseline).toHaveBeenCalledWith(
        "client-1",
        expect.objectContaining({
          metricKey: "forecast_accuracy",
          label: "Forecast accuracy",
          value: 42,
          unit: "%",
          measuredAt: "2030-01-02T00:00:00.000Z",
          source: "CRM",
          area: "sales-performance",
        }),
      );
    });
  }, 5_000);

  // C-EN-01
  it("rolls back an optimistic delete when the helper rejects", async () => {
    mocks.deleteBaseline.mockRejectedValueOnce(new Error("Delete blocked"));
    const user = userEvent.setup();
    await renderManager();

    // Shared delete-confirmation popup replaces window.confirm.
    await user.click(screen.getByRole("button", { name: "Delete" }));
    await user.click(screen.getByRole("button", { name: "Delete baseline" }));

    expect(await screen.findByText("Delete blocked")).toBeInTheDocument();
    expect(mocks.deleteBaseline).toHaveBeenCalledWith("client-1", baseline.id);
    expect(screen.getByText("Win rate")).toBeInTheDocument();
  }, 5_000);

  // C-EN-01
  it("filters clients by name, email, or phone with a field dropdown", async () => {
    const user = userEvent.setup();
    mocks.listClientAccessRequests.mockResolvedValue([
      approvedClient,
      {
        ...approvedClient,
        id: "request-2",
        account: {
          ...approvedClient.account,
          id: "client-2",
          name: "Beta Corp",
          email: "beta@corp.test",
          phone: "+1 555 987 6543",
        },
      },
    ]);
    renderTest(<AdminClientEngagement />);
    expect(
      await screen.findByText(/Editing engagement data for/),
    ).toBeInTheDocument();

    // No query: both approved clients are listed.
    await user.click(screen.getByRole("button", { name: "Approved client" }));
    expect(
      screen.getByRole("option", { name: /Acme Client/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: /Beta Corp/ }),
    ).toBeInTheDocument();
    await user.keyboard("{Escape}");

    // Search by email in "All fields" scope.
    await user.type(screen.getByLabelText("Search clients"), "beta@corp");
    await user.click(screen.getByRole("button", { name: "Approved client" }));
    expect(
      screen.getByRole("option", { name: /Beta Corp/ }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("option", { name: /Acme Client/ }),
    ).not.toBeInTheDocument();
    await user.keyboard("{Escape}");

    // Narrow scope to "Name": email no longer matches.
    await user.click(screen.getByRole("button", { name: "Search field" }));
    await user.click(screen.getByRole("option", { name: "Name" }));
    await user.click(screen.getByRole("button", { name: "Approved client" }));
    expect(
      screen.queryByRole("option", { name: /Beta Corp/ }),
    ).not.toBeInTheDocument();
    await user.keyboard("{Escape}");

    // Phone scope matches digits ignoring formatting.
    await user.clear(screen.getByLabelText("Search clients"));
    await user.type(screen.getByLabelText("Search clients"), "5559876543");
    await user.click(screen.getByRole("button", { name: "Search field" }));
    await user.click(screen.getByRole("option", { name: "Phone" }));
    await user.click(screen.getByRole("button", { name: "Approved client" }));
    expect(
      screen.getByRole("option", { name: /Beta Corp/ }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("option", { name: /Acme Client/ }),
    ).not.toBeInTheDocument();
  }, 5_000);

  // C-EN-01
  it("updates a record's sales area through the shared patch path", async () => {
    const user = userEvent.setup();
    const { container } = await renderManager();

    await user.selectOptions(
      container.querySelector("#baseline-area-baseline-1") as HTMLSelectElement,
      "sales-performance",
    );

    await waitFor(() => {
      expect(mocks.updateBaseline).toHaveBeenCalledWith(
        "client-1",
        baseline.id,
        {
          area: "sales-performance",
        },
      );
    });
    expect(
      screen.getByText("Baseline sales area updated."),
    ).toBeInTheDocument();
    expect(screen.queryByText("Item deleted.")).not.toBeInTheDocument();
  }, 5_000);
});
