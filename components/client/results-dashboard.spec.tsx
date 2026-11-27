import type { ReactNode } from "react";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { SalesAlignmentResultPayload } from "@/lib/assessment-results-api";
import { renderTest } from "@/test/helpers/render";

import { ResultsDashboard, type ResultRecord } from "./results-dashboard";

const mocks = vi.hoisted(() => ({
  openSchedule: vi.fn(),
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

vi.mock("@/components/schedule/schedule-provider", () => ({
  useScheduleAppointment: () => ({ openSchedule: mocks.openSchedule }),
}));

const viewer = {
  name: "Jane Doe",
  email: "jane@acme.test",
  role: "USER",
  homePath: "/dashboard",
};

const record: ResultRecord = {
  id: "result-1",
  firstName: "Jane",
  email: "jane@acme.test",
  overallScore: 72,
  maxScore: 100,
  createdAt: "2026-01-15T12:00:00.000Z",
};

const statement = {
  id: "statement-1",
  number: 1,
  title: "Pipeline consistency",
  prompt: "How consistent is your pipeline?",
  pillarNumber: "01",
  pillarTitle: "Pipeline",
  score: 4,
  maxScore: 10,
};

const payload: SalesAlignmentResultPayload = {
  version: 1,
  title: "Sales Alignment",
  overall: { score: 72, maxScore: 100 },
  pillars: [
    {
      number: "01",
      title: "Pipeline",
      description: "Forecast reliability",
      score: 8,
      maxScore: 10,
      statementIds: [],
    },
    {
      number: "02",
      title: "Coaching",
      description: "Manager coaching rhythm",
      score: 4,
      maxScore: 10,
      statementIds: [],
    },
  ],
  statements: [statement],
  closerReview: {
    allSame: false,
    showRelativeNote: false,
    statements: [statement],
  },
  copy: {
    eyebrow: "Your results",
    overallScoreLabel: "YOUR SALES ALIGNMENT SCORE",
    overallScoreSuffix: "/100",
    pillarScoreSuffix: "/10",
    statementScoresTitle: "Your statement scores",
    areasTitle: "AREAS FOR CLOSER REVIEW",
    areasSameRating: "All areas rated the same.",
    relativeReviewNote: "Compared with your other answers.",
    disclaimer: "Results are directional.",
    scheduleLabel: "Schedule a follow-up",
  },
};

describe("ResultsDashboard", () => {
  // C-AS-02
  it("renders the overall score, pillar scores and closer-review statement", () => {
    renderTest(
      <ResultsDashboard
        viewer={viewer}
        state={{ kind: "ok", record, payload }}
      />,
    );

    expect(screen.getByText("72")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Pipeline" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Coaching" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/Pipeline consistency/)).toHaveLength(2);
    expect(screen.getByText("Closer review")).toBeInTheDocument();
  });

  // C-AS-02
  it("opens the schedule dialog from the next-step card", async () => {
    const user = userEvent.setup();
    renderTest(
      <ResultsDashboard
        viewer={viewer}
        state={{ kind: "ok", record, payload }}
      />,
    );

    await user.click(
      screen.getByRole("button", { name: /Schedule a follow-up/i }),
    );

    expect(mocks.openSchedule).toHaveBeenCalledTimes(1);
  });

  // C-AS-02
  it("shows the unavailable fallback when no result is linked", () => {
    renderTest(
      <ResultsDashboard viewer={viewer} state={{ kind: "not-found" }} />,
    );

    expect(
      screen.getByRole("heading", { name: "Results not found" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/aren't linked to your account/),
    ).toBeInTheDocument();
  });
});
