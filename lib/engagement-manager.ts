import { adminFetch } from "@/lib/auth-api";
import type {
  ClientDashboardAssessment,
  ClientDashboardAssessmentHistoryItem,
  ClientEngagementStep,
  ClientEngagementView,
} from "@/lib/client-dashboard";

const BASE_PATH = "/api/v1/engagement/manage/clients";

export type ManageableClient = {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  companyName: string | null;
  configured: boolean;
  isProspect?: boolean;
};

export type EngagementManagerDetail = {
  clientId: string;
  clientName: string;
  clientEmail: string;
  raw: {
    companyName: string | null;
    startDate: string | null;
    endDate: string | null;
    durationDays: number | null;
    reviewStatus: string | null;
    reviewNote: string | null;
    reviewedAt: string | null;
    steps: unknown;
  } | null;
  view: ClientEngagementView;
  kpisImproving: number;
  targetsReached: number;
  openActions: number;
  kpiTracked: number;
  kpiTargets: number;
  assessment: ClientDashboardAssessment | null;
  assessments: ClientDashboardAssessmentHistoryItem[];
};

export type SaveEngagementPayload = {
  companyName: string | null;
  startDate: string | null;
  endDate: string | null;
  durationDays: number | null;
  reviewStatus: string | null;
  reviewNote: string | null;
  reviewedAt: string | null;
  steps: Array<
    Omit<ClientEngagementStep, "ownerName" | "updatedAt"> & {
      ownerName: string | null;
      updatedAt: string | null;
    }
  >;
};

export function listManageableClients() {
  return adminFetch<ManageableClient[]>(BASE_PATH);
}

export function getClientEngagement(clientId: string) {
  return adminFetch<EngagementManagerDetail>(
    `${BASE_PATH}/${encodeURIComponent(clientId)}`,
  );
}

export function saveClientEngagement(
  clientId: string,
  body: SaveEngagementPayload,
) {
  return adminFetch<EngagementManagerDetail>(
    `${BASE_PATH}/${encodeURIComponent(clientId)}`,
    { method: "PATCH", body: JSON.stringify(body) },
  );
}
