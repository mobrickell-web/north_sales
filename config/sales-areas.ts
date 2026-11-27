/**
 * Requirement #9 shared definition for the three dashboard sections.
 * Used by both dashboard versions, the area route and staff forms so the
 * labels, slugs and area links never drift apart.
 */
export const SALES_AREAS = [
  {
    id: "sales-performance",
    title: "Sales Performance",
    href: "/dashboard/overview/sales-performance",
  },
  {
    id: "sales-systems",
    title: "Sales Systems",
    href: "/dashboard/overview/sales-systems",
  },
  {
    id: "sales-leadership",
    title: "Sales Leadership",
    href: "/dashboard/overview/sales-leadership",
  },
] as const;

export type SalesAreaId = (typeof SALES_AREAS)[number]["id"];

export const SALES_AREA_IDS = SALES_AREAS.map((area) => area.id);

export const SALES_AREA_OPTIONS = [
  { value: "", label: "Auto-detect from record" },
  ...SALES_AREAS.map((area) => ({ value: area.id, label: area.title })),
];

/** Existing records already resolve to an area; staff can only override it. */
export const SALES_AREA_OVERRIDE_OPTIONS = SALES_AREAS.map((area) => ({
  value: area.id,
  label: area.title,
}));

const AREA_PATTERNS: Record<SalesAreaId, RegExp[]> = {
  "sales-performance": [
    /\bperform(?:ance|ing|s)?\b/g,
    /\bproductivity\b/g,
    /\bconsistency\b/g,
    /\bconversion\b/g,
    /\bconvert(?:ing|s|ed)?\b/g,
    /\bquota\b/g,
    /\btargets?\b/g,
    /\bcycles?\b/g,
    /\bclosing\b/g,
    /\bclose rate\b/g,
    /\bfollow[- ]?up\b/g,
    /\bprospecting\b/g,
  ],
  "sales-systems": [
    /\bsystems?\b/g,
    /\bcrm\b/g,
    /\bpipeline\b/g,
    /\bworkflow\b/g,
    /\bautomat(?:e|ed|ion|ing)\b/g,
    /\bprocess(?:es)?\b/g,
    /\bforecast(?:ing)?\b/g,
    /\breporting\b/g,
    /\bdashboard\b/g,
    /\bdata\b/g,
    /\btools?\b/g,
    /\btracking\b/g,
    /\bstages?\b/g,
  ],
  "sales-leadership": [
    /\bleadership\b/g,
    /\bleaders?\b/g,
    /\bmanagers?\b/g,
    /\bcoach(?:es|ing|ed)?\b/g,
    /\btraining\b/g,
    /\bteam\b/g,
    /\breps?\b/g,
    /\brepresentatives?\b/g,
    /\baccountability\b/g,
    /\bhiring\b/g,
    /\bonboarding\b/g,
    /\bculture\b/g,
    /\bmentor(?:ing|s)?\b/g,
  ],
};

export function isSalesAreaId(value: string): value is SalesAreaId {
  return SALES_AREA_IDS.some((id) => id === value);
}

export function getSalesArea(id: string) {
  return SALES_AREAS.find((area) => area.id === id) ?? null;
}

export function salesAreaHref(id: SalesAreaId, clientId?: string | null) {
  const area = getSalesArea(id);
  if (!area) return "/dashboard";
  if (!clientId) return area.href;
  return `${area.href}?client=${encodeURIComponent(clientId)}`;
}

export function salesAreaLabel(value: unknown): string {
  const id = normalizeSalesAreaId(value);
  if (!id) return "Not assigned";
  return getSalesArea(id)?.title ?? "Not assigned";
}

export function normalizeSalesAreaId(value: unknown): SalesAreaId | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  const match = SALES_AREAS.find(
    (area) => area.id === normalized || area.title.toLowerCase() === normalized,
  );
  return match?.id ?? null;
}

/** Same inference as the API, so older records still open the right area. */
export function inferSalesAreaId(
  ...values: Array<string | null | undefined>
): SalesAreaId | null {
  const text = values.filter(Boolean).join(" ").toLowerCase();
  if (!text) return null;

  let best: { id: SalesAreaId; score: number } | null = null;
  for (const area of SALES_AREAS) {
    const score = AREA_PATTERNS[area.id].reduce((total, pattern) => {
      pattern.lastIndex = 0;
      return total + (pattern.test(text) ? 1 : 0);
    }, 0);
    if (score > 0 && (!best || score > best.score)) {
      best = { id: area.id, score };
    }
  }
  return best?.id ?? null;
}

export function resolveSalesAreaId(
  explicit: unknown,
  ...values: Array<string | null | undefined>
): SalesAreaId | null {
  return normalizeSalesAreaId(explicit) ?? inferSalesAreaId(...values);
}
