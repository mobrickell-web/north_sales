import type { ReactNode } from "react";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { ClientDashboardData } from "@/lib/client-dashboard";
import { renderTest } from "@/test/helpers/render";

import { ClientDashboard } from "./client-dashboard";

const mocks = vi.hoisted(() => ({
  downloadClientReport: vi.fn(),
}));

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock("@/components/client/dashboard-shell", () => ({
  DashboardShell: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
}));

vi.mock("@/components/client/sales-area-links", () => ({
  SalesAreaLinks: ({
    areas,
  }: {
    clientId: string;
    areas: Array<{ id: string }>;
  }) => (
    <div data-testid="sales-area-links">
      {areas.map((area) => area.id).join(",")}
    </div>
  ),
}));

vi.mock("@/lib/client-report-api", () => ({
  downloadClientReport: mocks.downloadClientReport,
}));

const data: ClientDashboardData = {
  clientId: "client-1",
  companyName: "Acme Client",
  isProspect: false,
  engagement: {
    configured: false,
    companyName: "Acme Client",
    startDate: null,
    endDate: null,
    durationDays: null,
    durationLabel: null,
    currentDay: null,
    elapsedPercent: null,
    reviewStatus: null,
    reviewNote: null,
    reviewedAt: null,
    steps: [],
  },
  kpisImproving: 1,
  targetsReached: 1,
  openActions: 1,
  assessment: null,
  assessments: [],
  baselines: [],
  improvements: [],
  kpis: [],
  milestones: [],
  salesAreas: [
    {
      id: "sales-performance",
      title: "Sales Performance",
      baselines: [],
      milestones: [],
      actions: [],
      kpis: [],
      implementationCount: 0,
      openActions: 0,
      kpiCount: 0,
      targetsReached: 0,
    },
  ],
  // Normalization upstream keeps published client reports only.
  reports: [
    {
      id: "report-1",
      title: "Q1 Review",
      type: "QUARTERLY",
      period: "Q1 2030",
      publishedAt: "2030-01-02T12:00:00.000Z",
      summary: "Progress against the agreed plan.",
      originalFileName: "q1-review.pdf",
      contentType: "application/pdf",
      canDownload: true,
    },
  ],
};

describe("ClientDashboard", () => {
  // C-EN-02
  it("renders only the client's published reports and sales areas", async () => {
    mocks.downloadClientReport.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderTest(
      <ClientDashboard name="Jane Doe" email="jane@acme.test" data={data} />,
    );

    expect(screen.getByText("Q1 Review")).toBeInTheDocument();
    expect(screen.getByText(/Quarterly · Q1 2030/)).toBeInTheDocument();
    expect(screen.queryByText("Draft Board Deck")).not.toBeInTheDocument();

    expect(screen.getByTestId("sales-area-links")).toHaveTextContent(
      "sales-performance",
    );
    expect(screen.getByTestId("sales-area-links")).not.toHaveTextContent(
      "sales-systems",
    );

    expect(
      screen.queryByText("Client engagement data"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Publish" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Upload report" }),
    ).not.toBeInTheDocument();

    await user.click(
      within(screen.getByText("Q1 Review").closest("li")!).getByRole("button", {
        name: "Download",
      }),
    );
    expect(mocks.downloadClientReport).toHaveBeenCalledWith("report-1");
  }, 5_000);
});
