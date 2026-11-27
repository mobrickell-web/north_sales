import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { ResultsDashboard } from "@/components/client/results-dashboard";
import {
  type AssessmentResultDetail,
  clientSafeResultToSalesAlignmentPayload,
  parseSalesAlignmentResult,
} from "@/lib/assessment-results-api";
import type { ClientAssessmentPayload } from "@/lib/client-assessment-api";
import {
  ServerApiError,
  getAccountHomePath,
  requireAccount,
  serverApiFetch,
} from "@/lib/server-auth";

export const metadata: Metadata = {
  title: "Assessment Results · North Point Sales Group",
  robots: { index: false, follow: false },
};

type LoadedResult =
  | {
      status: "ok";
      record: {
        id: string;
        firstName: string;
        email: string;
        overallScore: number;
        maxScore: number;
        createdAt: string;
        emailSentAt?: string | null;
        emailError?: string | null;
      };
      payload: NonNullable<ReturnType<typeof parseSalesAlignmentResult>>;
    }
  | { status: "not-found" }
  | { status: "error"; message: string };

function firstNameOf(name: string) {
  return name.trim().split(/\s+/)[0] || name;
}

async function loadLegacyResult(id: string): Promise<LoadedResult> {
  try {
    const result = await serverApiFetch<AssessmentResultDetail>(
      `/api/v1/assessment-results/${encodeURIComponent(id)}`,
    );
    const payload = parseSalesAlignmentResult(result.result);
    if (!payload) {
      return {
        status: "error",
        message: "These results were saved in a format we can't display.",
      };
    }
    return {
      status: "ok",
      record: {
        id: result.id,
        firstName: result.firstName,
        email: result.email,
        overallScore: result.overallScore,
        maxScore: result.maxScore,
        createdAt: result.createdAt,
        emailSentAt: result.emailSentAt,
        emailError: result.emailError,
      },
      payload,
    };
  } catch (cause) {
    if (cause instanceof ServerApiError) {
      if (cause.status === 401) redirect("/login");
      if (
        cause.status === 404 ||
        cause.status === 403 ||
        cause.status === 400
      ) {
        return { status: "not-found" };
      }
    }
    return {
      status: "error",
      message: "We could not load these results. Please refresh the page.",
    };
  }
}

async function loadClientInstanceResult(
  id: string,
  account: { name: string; email: string },
): Promise<LoadedResult> {
  try {
    const payload = await serverApiFetch<ClientAssessmentPayload>(
      `/api/v1/client/assessment/instances/${encodeURIComponent(id)}`,
    );

    if (
      payload.instance?.status !== "COMPLETED" ||
      !payload.result ||
      !payload.instance
    ) {
      return { status: "not-found" };
    }

    return {
      status: "ok",
      record: {
        id: payload.instance.id,
        firstName: firstNameOf(account.name),
        email: account.email,
        overallScore: payload.result.overallScore,
        maxScore: 100,
        createdAt: payload.instance.submittedAt ?? new Date().toISOString(),
      },
      payload: clientSafeResultToSalesAlignmentPayload(
        payload.assessment.title,
        payload.result,
      ),
    };
  } catch (cause) {
    if (cause instanceof ServerApiError) {
      if (cause.status === 401) redirect("/login");
      if (
        cause.status === 404 ||
        cause.status === 403 ||
        cause.status === 400
      ) {
        return { status: "not-found" };
      }
    }
    return {
      status: "error",
      message: "We could not load these results. Please refresh the page.",
    };
  }
}

export default async function AssessmentResultPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const account = await requireAccount();
  const { id } = await params;

  const loaded =
    account.role === "USER"
      ? await loadClientInstanceResult(id, account)
      : await loadLegacyResult(id);

  // Clients may still open legacy AssessmentResult IDs from older flows.
  const resolved =
    account.role === "USER" && loaded.status === "not-found"
      ? await loadLegacyResult(id)
      : loaded;

  const viewer = {
    name: account.name,
    email: account.email,
    role: account.role,
    homePath: getAccountHomePath(account),
  };

  if (resolved.status !== "ok") {
    return (
      <ResultsDashboard
        viewer={viewer}
        state={
          resolved.status === "not-found"
            ? { kind: "not-found" }
            : { kind: "error", message: resolved.message }
        }
      />
    );
  }

  return (
    <ResultsDashboard
      viewer={viewer}
      state={{
        kind: "ok",
        record: resolved.record,
        payload: resolved.payload,
      }}
    />
  );
}
