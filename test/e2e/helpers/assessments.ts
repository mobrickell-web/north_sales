import { randomUUID } from "node:crypto";

import type { APIRequestContext } from "@playwright/test";

import {
  apiCall,
  createApprovedClient,
  uniqueEmail,
  withAdminApi,
} from "./auth";

export const E2E_PASSWORD = process.env.E2E_PASSWORD ?? "E2ePassw0rd!";

/** Three deterministic questions scoring 70 for { q1: 8, q2: "yes", q3: 0 }. */
export const ASSESSMENT_DOCUMENT = {
  resultText: "Thanks for completing the assessment.",
  settings: { introduction: "", allowRetake: false },
  sections: [
    {
      id: "section-1",
      title: "Alignment",
      questions: [
        {
          id: "q1",
          prompt: "Rate your alignment",
          type: "scale",
          required: true,
          lowLabel: "Low",
          highLabel: "High",
        },
        {
          id: "q2",
          prompt: "Do you have a plan?",
          type: "yes-no",
          required: true,
        },
        {
          id: "q3",
          prompt: "Pick one",
          type: "multiple-choice",
          required: true,
          options: ["a", "b", "c", "d"],
        },
      ],
    },
  ],
};

export const EXPECTED_SCORE = 70;
export const E2E_ANSWERS = { q1: 8, q2: "yes", q3: 0 } as const;

type Assessment = {
  id: string;
  slug: string;
  title: string;
  status: string;
  isClientPrimary: boolean;
};

export type AssessmentFixture = {
  assessmentId: string;
  slug: string;
  restorePrimary: () => Promise<void>;
};

export type ClientFixture = {
  id: string;
  name: string;
  email: string;
  password: string;
};

export type InstanceResult = {
  overallScore: number;
  maxScore: number;
  scoredQuestions?: unknown[];
};

export type ClientInstanceDetail = {
  instance: { id: string; clientId: string; status: string };
  result: InstanceResult | null;
};

export type AdminInstanceDetail = {
  id: string;
  clientId: string;
  status: string;
  result: InstanceResult | null;
};

export type OnBehalfToken = {
  token: string;
  instanceId: string;
  clientId: string;
  path: string;
};

/**
 * Creates a fresh published assessment and makes it the client-facing primary.
 * The caller must await `restorePrimary()` when the test finishes so other
 * browser projects still see their own fixture.
 */
export async function createPublishedAssessmentFixture(
  label: string,
): Promise<AssessmentFixture> {
  const slug = `e2e-${label}-${Date.now()}-${randomUUID().slice(0, 8)}`;
  let previousPrimaryId: string | null = null;
  let assessmentId = "";

  await withAdminApi(async (context) => {
    const existing = await apiCall<{ id: string } | null>(
      context,
      "/api/v1/assessments/client-primary",
      { allowError: true },
    );
    if (existing.response.ok() && existing.data?.id) {
      previousPrimaryId = existing.data.id;
    }

    const created = await apiCall<Assessment>(
      context,
      "/api/v1/admin/assessments",
      {
        method: "POST",
        data: {
          slug,
          title: "Sales Alignment Assessment",
          document: ASSESSMENT_DOCUMENT,
        },
      },
    );
    assessmentId = created.data.id;

    await apiCall(context, `/api/v1/admin/assessments/${assessmentId}/status`, {
      method: "PATCH",
      data: { status: "PUBLISHED" },
    });
    await apiCall(
      context,
      `/api/v1/admin/assessments/${assessmentId}/client-primary`,
      { method: "POST", data: { enabled: true } },
    );
  });

  return {
    assessmentId,
    slug,
    restorePrimary: async () => {
      await withAdminApi(async (context) => {
        if (previousPrimaryId && previousPrimaryId !== assessmentId) {
          await apiCall(
            context,
            `/api/v1/admin/assessments/${previousPrimaryId}/client-primary`,
            { method: "POST", data: { enabled: true } },
          );
          return;
        }
        await apiCall(
          context,
          `/api/v1/admin/assessments/${assessmentId}/client-primary`,
          { method: "POST", data: { enabled: false } },
        );
      });
    },
  };
}

export async function createClientFixture(
  label: string,
): Promise<ClientFixture> {
  const name = `E2E ${label} Client`;
  const email = uniqueEmail(`e2e-${label}`);
  const created = await createApprovedClient({
    name,
    email,
    password: E2E_PASSWORD,
  });
  return { id: created.id, name, email, password: E2E_PASSWORD };
}

export async function createInstanceForClient(
  clientId: string,
  assessmentId: string,
): Promise<string> {
  return withAdminApi(async (context) => {
    const { data } = await apiCall<{ id: string }>(
      context,
      `/api/v1/admin/clients/${clientId}/instances`,
      { method: "POST", data: { assessmentId } },
    );
    return data.id;
  });
}

export async function issueOnBehalfToken(
  instanceId: string,
): Promise<OnBehalfToken> {
  return withAdminApi(async (context) => {
    const { data } = await apiCall<OnBehalfToken>(
      context,
      `/api/v1/admin/instances/${instanceId}/on-behalf`,
      { method: "POST" },
    );
    return data;
  });
}

export async function getClientInstance(
  context: APIRequestContext,
  instanceId: string,
  allowError = false,
) {
  return apiCall<ClientInstanceDetail>(
    context,
    `/api/v1/client/assessment/instances/${instanceId}`,
    { allowError },
  );
}

export async function getAdminInstance(instanceId: string) {
  return withAdminApi(async (context) => {
    const { data } = await apiCall<AdminInstanceDetail>(
      context,
      `/api/v1/admin/instances/${instanceId}`,
    );
    return data;
  });
}
