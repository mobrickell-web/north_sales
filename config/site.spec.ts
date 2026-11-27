import { describe, expect, it } from "vitest";

import {
  getPillarThemeKpis,
  getPillarThemeKpisOpeningLine,
  getSalesComponentKpis,
} from "./site";

describe("site config KPI selectors", () => {
  // U-AS-04
  it("returns known sales component KPIs", () => {
    expect(getSalesComponentKpis(1)?.map((kpi) => kpi.title)).toContain(
      "Sales Target Attainment",
    );
    expect(getSalesComponentKpis(2)?.map((kpi) => kpi.title)).toContain(
      "Average Sales-Cycle Length",
    );
    expect(getSalesComponentKpis(0)).toBeUndefined();
    expect(getSalesComponentKpis(999)).toBeUndefined();
  });

  // U-CF-02
  it("returns known pillar/theme KPIs and degrades gracefully", () => {
    expect(
      getPillarThemeKpis("sales-performance", "Increase Productivity")?.map(
        (kpi) => kpi.title,
      ),
    ).toEqual([
      "Revenue per salesperson",
      "Qualified opportunities per salesperson",
      "Number of closed sales per salesperson",
    ]);
    expect(getPillarThemeKpis("sales-systems", "Sales Process")).toBeDefined();
    expect(
      getPillarThemeKpis("sales-leadership", "Improve Accountability"),
    ).toBeDefined();
    expect(
      getPillarThemeKpis("sales-performance", "Unknown Theme"),
    ).toBeUndefined();
    expect(
      getPillarThemeKpis("unknown-pillar", "Increase Productivity"),
    ).toBeUndefined();
  });

  // U-AS-04
  it("builds the pillar KPI opening line", () => {
    expect(getPillarThemeKpisOpeningLine("Increase Productivity")).toBe(
      "Below are examples of KPIs we may use to measure productivity.",
    );
    expect(getPillarThemeKpisOpeningLine("CRM Optimization")).toBe(
      "Below are examples of KPIs we may use to measure CRM utilization.",
    );
    expect(getPillarThemeKpisOpeningLine("Custom Theme")).toBe(
      "Below are examples of KPIs we may use to measure custom theme.",
    );
  });
});
