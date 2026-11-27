import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type {
  ClientBaseline,
  ClientImprovement,
  ClientKpi,
  ClientMilestone,
} from "@/lib/client-dashboard";
import { renderTest } from "@/test/helpers/render";

import {
  BaselinesTable,
  ImprovementsList,
  KpiPanel,
  MilestonesTable,
} from "./implementation-records";

function dateLabel(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}

const baselines: ClientBaseline[] = [
  {
    id: "baseline-1",
    metricKey: "win_rate",
    label: "Win rate",
    value: 42.5,
    unit: "%",
    measuredAt: "2030-01-02T00:00:00",
    source: "CRM",
    area: "sales-performance",
  },
];

const improvements: ClientImprovement[] = [
  {
    id: "improvement-1",
    title: "Adopt CRM stages",
    description: "Use the agreed pipeline stages.",
    ownerName: "Alex",
    ownerSide: "NPSG",
    status: "IN_PROGRESS",
    targetDate: "2030-02-03T00:00:00",
    agreedAt: "2030-01-01T00:00:00",
    area: "sales-systems",
  },
];

const kpis: ClientKpi[] = [
  {
    id: "kpi-older",
    metricKey: "win_rate",
    value: 40,
    measuredAt: "2030-01-01T00:00:00",
    target: 50,
    area: "sales-performance",
  },
  {
    id: "kpi-latest",
    metricKey: "win_rate",
    value: 45,
    measuredAt: "2030-01-02T00:00:00",
    target: 50,
    area: "sales-performance",
  },
];

const milestones: ClientMilestone[] = [
  {
    id: "milestone-1",
    title: "Kickoff",
    startDate: "2030-01-02T00:00:00",
    dueDate: "2030-01-31T00:00:00",
    ownerName: "Jamie",
    ownerSide: "NPSG",
    status: "COMPLETED",
    area: "sales-performance",
  },
];

describe("implementation records", () => {
  // C-EN-03
  it("renders baseline, improvement, KPI and milestone values from normalized data", () => {
    renderTest(
      <>
        <BaselinesTable rows={baselines} />
        <ImprovementsList rows={improvements} />
        <KpiPanel rows={kpis} />
        <MilestonesTable rows={milestones} />
      </>,
    );

    const [baselineTable, milestoneTable] = screen.getAllByRole("table");
    expect(within(baselineTable).getByText("Win rate")).toBeInTheDocument();
    expect(within(baselineTable).getByText("42.5 %")).toBeInTheDocument();
    expect(
      within(baselineTable).getByText(dateLabel("2030-01-02T00:00:00")),
    ).toBeInTheDocument();
    expect(within(baselineTable).getByText("CRM")).toBeInTheDocument();

    expect(screen.getByText("Adopt CRM stages")).toBeInTheDocument();
    expect(screen.getByText(/Owner: Alex · NPSG · Target/)).toBeInTheDocument();
    expect(screen.getByText("In Progress")).toBeInTheDocument();

    expect(screen.getByText("win rate")).toBeInTheDocument();
    expect(screen.getByText("45")).toBeInTheDocument();
    expect(screen.getByText(/Target 50/)).toBeInTheDocument();
    expect(screen.getByText(/vs prior/)).toBeInTheDocument();

    expect(within(milestoneTable).getByText("Kickoff")).toBeInTheDocument();
    expect(
      within(milestoneTable).getByText(dateLabel("2030-01-31T00:00:00")),
    ).toBeInTheDocument();
    expect(
      within(milestoneTable).getByText("Jamie · NPSG"),
    ).toBeInTheDocument();
    expect(within(milestoneTable).getByText("Completed")).toBeInTheDocument();
  });
});
