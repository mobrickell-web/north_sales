import type { ReactNode } from "react";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PublishedAssessment } from "@/lib/published-assessments";
import { renderTest } from "@/test/helpers/render";

import { SalesAlignmentAssessment } from "./sales-alignment-assessment";

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  claimAssessmentResult: vi.fn(),
  submitOnBehalfAssessmentResult: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace }),
}));

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock("@/lib/assessment-results-api", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/assessment-results-api")>();
  return {
    ...actual,
    claimAssessmentResult: mocks.claimAssessmentResult,
    submitOnBehalfAssessmentResult: mocks.submitOnBehalfAssessmentResult,
  };
});

const assessment: PublishedAssessment = {
  id: "assessment-1",
  slug: "sales-alignment",
  title: "Sales Alignment",
  status: "PUBLISHED",
  document: {
    resultText: "Your alignment results",
    settings: {
      introduction: "Rate each statement honestly.",
      allowRetake: true,
    },
    sections: [
      {
        id: "section-1",
        title: "Pipeline",
        questions: [
          {
            id: "question-1",
            prompt: "How consistent is your pipeline?",
            type: "five-point-scale",
            required: true,
          },
        ],
      },
      {
        id: "section-2",
        title: "Coaching",
        questions: [
          {
            id: "question-2",
            prompt: "What is your biggest coaching gap?",
            type: "short-answer",
            required: true,
          },
        ],
      },
    ],
  },
  publishedAt: "2026-01-01T00:00:00.000Z",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

async function answerAllQuestions(user: ReturnType<typeof userEvent.setup>) {
  const scale = screen.getByRole("group", {
    name: "How consistent is your pipeline?",
  });
  await user.click(within(scale).getByRole("radio", { name: "8" }));
  await user.type(
    screen.getByRole("textbox", {
      name: "What is your biggest coaching gap?",
    }),
    "Weekly pipeline reviews",
  );
}

async function fillIdentity(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("First name"), "Jane");
  await user.type(screen.getByLabelText("Email"), "jane@acme.test");
  await user.type(
    screen.getByLabelText("Set temporary password"),
    "temporary-pass-123",
  );
}

describe("SalesAlignmentAssessment", () => {
  beforeEach(() => {
    Element.prototype.scrollIntoView = vi.fn();
    mocks.claimAssessmentResult.mockResolvedValue({ id: "result-1" });
  });

  // C-AS-01
  it("blocks submission until every required question is answered", async () => {
    const user = userEvent.setup();
    renderTest(<SalesAlignmentAssessment assessmentData={assessment} />);

    await user.click(screen.getByRole("button", { name: /View My Results/ }));

    expect(
      screen.getByText(
        /Please answer all required questions before viewing results/,
      ),
    ).toBeInTheDocument();
    expect(mocks.claimAssessmentResult).not.toHaveBeenCalled();
  });

  // C-AS-01
  it("submits normalized answers once and opens the saved result", async () => {
    const user = userEvent.setup();
    renderTest(<SalesAlignmentAssessment assessmentData={assessment} />);

    await answerAllQuestions(user);
    await fillIdentity(user);
    await user.click(screen.getByRole("button", { name: /View My Results/ }));

    expect(mocks.claimAssessmentResult).toHaveBeenCalledTimes(1);
    expect(mocks.claimAssessmentResult).toHaveBeenCalledWith(
      expect.objectContaining({
        assessment: "sales-alignment",
        firstName: "Jane",
        email: "jane@acme.test",
        password: "temporary-pass-123",
        overallScore: 80,
        answers: { "question-1": 8 },
      }),
    );
    expect(mocks.replace).toHaveBeenCalledWith("/dashboard/results/result-1");
  });
});
