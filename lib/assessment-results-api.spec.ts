import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getStoredAdmin, type AdminProfile } from "./auth-api";
import type { ClientSafeAssessmentResult } from "./client-assessment-api";
import {
  SALES_ALIGNMENT_ASSESSMENT,
  claimAssessmentResult,
  clientSafeResultToSalesAlignmentPayload,
  getAssessmentResult,
  listMyAssessmentResults,
  parseSalesAlignmentResult,
  resendAssessmentResultsEmail,
  submitAssessmentResult,
  submitOnBehalfAssessmentResult,
  type SalesAlignmentResultPayload,
  type SubmitAssessmentResultInput,
} from "./assessment-results-api";
import { jsonEnvelope, mockFetch } from "../test/helpers/fetch";

const validPayload: SalesAlignmentResultPayload = {
  version: 1,
  title: "Sales Alignment",
  overall: { score: 70, maxScore: 100 },
  pillars: [
    {
      number: "1",
      title: "Sales Performance",
      description: "Current performance",
      score: 7,
      maxScore: 10,
      statementIds: ["q1"],
    },
  ],
  statements: [
    {
      id: "q1",
      number: 1,
      title: "Do you track targets?",
      prompt: "Do you track targets?",
      pillarNumber: "1",
      pillarTitle: "Sales Performance",
      score: 7,
      maxScore: 10,
    },
  ],
  closerReview: {
    allSame: false,
    showRelativeNote: true,
    statements: [
      {
        id: "q2",
        number: 2,
        title: "How often do you review forecasts?",
        prompt: "How often do you review forecasts?",
        pillarNumber: "1",
        pillarTitle: "Sales Performance",
        score: 4,
        maxScore: 10,
      },
    ],
  },
  copy: {
    eyebrow: "Results",
    overallScoreLabel: "Overall score",
    overallScoreSuffix: "/100",
    pillarScoreSuffix: "/10",
    statementScoresTitle: "Statement scores",
    areasTitle: "Areas for closer review",
    areasSameRating: "All scored responses were equal.",
    relativeReviewNote: "Scored lower relative to other responses.",
    disclaimer: "For discussion only.",
    scheduleLabel: "Schedule a conversation",
  },
};

const clientResult: ClientSafeAssessmentResult = {
  overallScore: 72,
  sectionBreakdowns: [
    {
      id: "section-1",
      number: "1",
      title: "Sales Performance",
      description: "Revenue and activity",
      score: 8,
      hasScores: true,
    },
  ],
  scoredQuestions: [
    {
      id: "q1",
      number: 1,
      prompt: "Do you track targets?",
      sectionId: "section-1",
      sectionTitle: "Sales Performance",
      score: 8,
    },
  ],
  review: [
    {
      id: "r1",
      number: 2,
      prompt: "How often do you review forecasts?",
      sectionTitle: "Sales Performance",
      score: 5,
    },
  ],
  allSame: false,
  resultText: "Client-safe result text",
};

describe("parseSalesAlignmentResult", () => {
  // U-AS-01
  it("returns a structurally valid stored result unchanged", () => {
    expect(parseSalesAlignmentResult(validPayload)).toEqual(validPayload);
  });

  // U-AS-01
  it("returns null for missing or malformed sections without throwing", () => {
    expect(parseSalesAlignmentResult(null)).toBeNull();
    expect(parseSalesAlignmentResult("not-json")).toBeNull();
    expect(parseSalesAlignmentResult([])).toBeNull();
    expect(
      parseSalesAlignmentResult({ ...validPayload, overall: null }),
    ).toBeNull();
    expect(
      parseSalesAlignmentResult({ ...validPayload, pillars: "nope" }),
    ).toBeNull();
    expect(
      parseSalesAlignmentResult({ ...validPayload, statements: undefined }),
    ).toBeNull();
    expect(parseSalesAlignmentResult({ ...validPayload, copy: [] })).toBeNull();
    expect(
      parseSalesAlignmentResult({
        ...validPayload,
        closerReview: { allSame: false, statements: "nope" },
      }),
    ).toBeNull();
  });
});

describe("clientSafeResultToSalesAlignmentPayload", () => {
  // U-AS-02
  it("maps client-safe results into the results dashboard shape", () => {
    const payload = clientSafeResultToSalesAlignmentPayload(
      "Prospect Result",
      clientResult,
    );

    expect(payload.version).toBe(1);
    expect(payload.title).toBe("Prospect Result");
    expect(payload.overall).toEqual({ score: 72, maxScore: 100 });
    expect(payload.pillars[0]).toMatchObject({
      number: "1",
      title: "Sales Performance",
      description: "Revenue and activity",
      score: 8,
      maxScore: 10,
      statementIds: ["q1"],
    });
    expect(payload.statements[0]).toMatchObject({
      id: "q1",
      number: 1,
      prompt: "Do you track targets?",
      pillarNumber: "1",
      pillarTitle: "Sales Performance",
      score: 8,
      maxScore: 10,
    });
    expect(payload.closerReview).toMatchObject({
      allSame: false,
      showRelativeNote: true,
    });
    expect(payload.closerReview.statements[0]).toMatchObject({
      id: "r1",
      number: 2,
      score: 5,
      maxScore: 10,
    });
    expect(payload.copy.eyebrow).toBe("Results");
    expect(payload.copy.scheduleLabel).toBe("Schedule a conversation");
  });

  // U-AS-02
  it("omits answer keys and scoring config and truncates long statement titles", () => {
    const longPrompt = "This is a deliberately long assessment prompt ".repeat(
      3,
    );
    const resultWithSecrets = {
      ...clientResult,
      scoredQuestions: [
        { ...clientResult.scoredQuestions[0], prompt: longPrompt },
      ],
      review: [],
      answerKey: { q1: 10 },
      scoringConfig: { weights: { q1: 1 } },
    } as ClientSafeAssessmentResult & {
      answerKey: unknown;
      scoringConfig: unknown;
    };

    const payload = clientSafeResultToSalesAlignmentPayload(
      "Long prompt",
      resultWithSecrets,
    );
    const serialized = JSON.stringify(payload);

    expect(payload.statements[0].prompt).toBe(longPrompt);
    expect(payload.statements[0].title.length).toBeLessThanOrEqual(70);
    expect(payload.statements[0].title.endsWith("…")).toBe(true);
    expect(payload.closerReview.showRelativeNote).toBe(false);
    expect(serialized).not.toContain("answerKey");
    expect(serialized).not.toContain("scoringConfig");
  });
});

describe("assessment-results API client", () => {
  const admin: AdminProfile = {
    id: "admin-1",
    name: "Test Admin",
    email: "admin@example.test",
    role: "SUPER_ADMIN",
    position: null,
  };

  const submitInput: SubmitAssessmentResultInput = {
    assessment: SALES_ALIGNMENT_ASSESSMENT,
    firstName: "Jane",
    email: "jane@example.test",
    overallScore: 70,
    maxScore: 100,
    answers: { q1: 7 },
    result: validPayload,
  };

  function requestSummary(init?: RequestInit) {
    return {
      method: init?.method,
      body:
        typeof init?.body === "string"
          ? (JSON.parse(init.body) as unknown)
          : undefined,
    };
  }

  beforeEach(() => {
    window.sessionStorage.clear();
  });

  afterEach(() => {
    window.sessionStorage.clear();
    vi.unstubAllGlobals();
  });

  // S-AS-02
  it("posts public and on-behalf submissions to their distinct endpoints", async () => {
    const fetchMock = mockFetch(
      jsonEnvelope({ id: "result-1" }),
      jsonEnvelope({ id: "result-2" }),
    );

    await expect(submitAssessmentResult(submitInput)).resolves.toEqual({
      id: "result-1",
    });
    await expect(
      submitOnBehalfAssessmentResult({
        ...submitInput,
        lastName: "Doe",
        companyName: "Acme",
      }),
    ).resolves.toEqual({ id: "result-2" });

    const [first, second] = fetchMock.mock.calls;
    expect(String(first[0])).toContain("/api/v1/assessment-results");
    expect(String(first[0])).not.toContain("/on-behalf");
    expect(requestSummary(first[1])).toEqual({
      method: "POST",
      body: submitInput,
    });
    expect(String(second[0])).toContain("/api/v1/assessment-results/on-behalf");
    expect(requestSummary(second[1])).toEqual({
      method: "POST",
      body: { ...submitInput, lastName: "Doe", companyName: "Acme" },
    });
  });

  // S-AS-02
  it("stores the profile returned by a claimed result", async () => {
    const claimed = {
      id: "result-3",
      tokenType: "Bearer" as const,
      expiresIn: 900,
      refreshExpiresIn: 3600,
      admin,
    };
    const fetchMock = mockFetch(jsonEnvelope(claimed));

    await expect(
      claimAssessmentResult({ ...submitInput, password: "pw" }),
    ).resolves.toEqual(claimed);

    expect(getStoredAdmin()).toEqual(admin);
    expect(String(fetchMock.mock.calls[0][0])).toContain(
      "/api/v1/assessment-results/claim",
    );
    expect(requestSummary(fetchMock.mock.calls[0][1])).toEqual({
      method: "POST",
      body: { ...submitInput, password: "pw" },
    });
  });

  // S-AS-02
  it("reads my results, detail and resend endpoints with encoded IDs", async () => {
    const fetchMock = mockFetch(
      jsonEnvelope([]),
      jsonEnvelope({ id: "result/4", answers: {}, result: null }),
      jsonEnvelope({ emailSent: true, emailError: null }),
    );

    await listMyAssessmentResults();
    await getAssessmentResult("result/4");
    await resendAssessmentResultsEmail("result/4");

    expect(
      fetchMock.mock.calls.map(([url, init]) => ({
        path: String(url).replace(/^.*(?=\/api\/v1)/, ""),
        method: init?.method,
      })),
    ).toEqual([
      { path: "/api/v1/assessment-results/mine", method: undefined },
      {
        path: "/api/v1/assessment-results/result%2F4",
        method: undefined,
      },
      {
        path: "/api/v1/assessment-results/result%2F4/resend-email",
        method: "POST",
      },
    ]);
  });
});
