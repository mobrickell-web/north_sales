import { describe, expect, it } from "vitest";

import {
  SALES_AREAS,
  getSalesArea,
  inferSalesAreaId,
  isSalesAreaId,
  normalizeSalesAreaId,
  resolveSalesAreaId,
  salesAreaHref,
  salesAreaLabel,
} from "./sales-areas";

describe("sales area config", () => {
  // U-CF-01
  it("keeps ids, titles and dashboard links stable", () => {
    expect(SALES_AREAS.map((area) => area.id)).toEqual([
      "sales-performance",
      "sales-systems",
      "sales-leadership",
    ]);
    expect(SALES_AREAS.map((area) => area.title)).toEqual([
      "Sales Performance",
      "Sales Systems",
      "Sales Leadership",
    ]);
    expect(SALES_AREAS.map((area) => area.href)).toEqual([
      "/dashboard/overview/sales-performance",
      "/dashboard/overview/sales-systems",
      "/dashboard/overview/sales-leadership",
    ]);
    expect(isSalesAreaId("sales-systems")).toBe(true);
    expect(isSalesAreaId("unknown")).toBe(false);
    expect(getSalesArea("sales-leadership")?.title).toBe("Sales Leadership");
    expect(getSalesArea("unknown")).toBeNull();
  });

  // U-CF-01
  it("normalizes explicit ids and titles before falling back to inference", () => {
    expect(normalizeSalesAreaId("  SALES PERFORMANCE ")).toBe(
      "sales-performance",
    );
    expect(normalizeSalesAreaId("Sales Systems")).toBe("sales-systems");
    expect(normalizeSalesAreaId(42)).toBeNull();
    expect(resolveSalesAreaId("sales-leadership", "CRM pipeline")).toBe(
      "sales-leadership",
    );
    expect(resolveSalesAreaId("", "CRM pipeline and forecasting")).toBe(
      "sales-systems",
    );
    expect(resolveSalesAreaId(null)).toBeNull();
  });

  // U-CF-01
  it("infers an area from free text with explicit precedence", () => {
    expect(inferSalesAreaId(null, "quota and close rate")).toBe(
      "sales-performance",
    );
    expect(inferSalesAreaId(undefined, "CRM workflow dashboard")).toBe(
      "sales-systems",
    );
    expect(inferSalesAreaId("coaching", "team leadership")).toBe(
      "sales-leadership",
    );
    expect(inferSalesAreaId()).toBeNull();
  });

  // U-CF-01
  it("builds labels and client-scoped links", () => {
    expect(salesAreaLabel("sales-systems")).toBe("Sales Systems");
    expect(salesAreaLabel(null)).toBe("Not assigned");
    expect(salesAreaHref("sales-performance")).toBe(
      "/dashboard/overview/sales-performance",
    );
    expect(salesAreaHref("sales-performance", "client/42")).toBe(
      "/dashboard/overview/sales-performance?client=client%2F42",
    );
  });
});
