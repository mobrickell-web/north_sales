import { afterEach, describe, expect, it, vi } from "vitest";

import {
  getOnBehalfAssessment,
  submitOnBehalfAssessment,
  type OnBehalfAssessmentPayload,
} from "./on-behalf-api";
import { jsonEnvelope, mockFetch } from "../test/helpers/fetch";

const assessment: OnBehalfAssessmentPayload = {
  instance: {
    id: "instance-1",
    status: "PENDING",
    submittedAt: null,
    completedBy: null,
    onBehalfOf: null,
  },
  assessment: {
    id: "assessment-1",
    slug: "sales-alignment",
    title: "Sales Alignment",
    document: {
      resultText: "Result copy",
      settings: { introduction: "Intro", allowRetake: false },
      sections: [],
    },
  },
  result: null,
};

describe("on-behalf assessment API client", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // S-OB-01
  it("encodes the token and posts answers to the submit endpoint", async () => {
    const answers = { q1: 7, q2: "yes" };
    const fetchMock = mockFetch(
      jsonEnvelope(assessment),
      jsonEnvelope({ ...assessment, title: "Submitted" }),
    );

    await expect(getOnBehalfAssessment("token/1")).resolves.toEqual(assessment);
    await expect(
      submitOnBehalfAssessment("token/1", answers),
    ).resolves.toMatchObject({ title: "Submitted" });

    expect(
      fetchMock.mock.calls.map(([url, init]) => ({
        path: String(url).replace(/^.*(?=\/api\/v1)/, ""),
        method: init?.method,
        body:
          typeof init?.body === "string"
            ? (JSON.parse(init.body) as unknown)
            : undefined,
      })),
    ).toEqual([
      {
        path: "/api/v1/on-behalf/token%2F1",
        method: undefined,
        body: undefined,
      },
      {
        path: "/api/v1/on-behalf/token%2F1/submit",
        method: "POST",
        body: { answers },
      },
    ]);
  });
});
