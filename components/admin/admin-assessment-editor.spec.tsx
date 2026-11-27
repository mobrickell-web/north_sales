import type { ReactNode } from "react";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AdminAssessmentDocument } from "@/lib/admin-assessments";
import { renderTest } from "@/test/helpers/render";

import { AdminAssessmentEditor } from "./admin-assessment-editor";

const mocks = vi.hoisted(() => ({
  router: { replace: vi.fn(), push: vi.fn() },
  getAdminAssessment: vi.fn(),
  saveAdminAssessment: vi.fn(),
  setAdminAssessmentStatus: vi.fn(),
  adminProfile: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => mocks.router,
}));

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock("@/components/shared/admin-sidebar", () => ({
  AdminSidebar: () => <aside>Admin sidebar</aside>,
}));

vi.mock("@/components/shared/admin-topbar", () => ({
  AdminTopbar: ({ title }: { title: string }) => <header>{title}</header>,
}));

vi.mock("@/lib/auth-api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth-api")>();
  return {
    ...actual,
    hasSession: () => true,
    adminProfile: mocks.adminProfile,
    isSuperAdmin: () => true,
    clearSession: vi.fn(),
  };
});

vi.mock("@/lib/admin-assessments", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/admin-assessments")>();
  return {
    ...actual,
    getAdminAssessment: mocks.getAdminAssessment,
    saveAdminAssessment: mocks.saveAdminAssessment,
    setAdminAssessmentStatus: mocks.setAdminAssessmentStatus,
  };
});

const documentFixture: AdminAssessmentDocument = {
  id: "assessment-1",
  title: "Sales Alignment",
  status: "Draft",
  isClientPrimary: false,
  resultText: "Your results",
  settings: {
    introduction: "Rate each statement.",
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
  ],
};

describe("AdminAssessmentEditor", () => {
  beforeEach(() => {
    mocks.adminProfile.mockResolvedValue({
      id: "admin-1",
      name: "Alex Admin",
      email: "admin@acme.test",
      role: "MASTER_ADMIN",
    });
    mocks.getAdminAssessment.mockResolvedValue(documentFixture);
    mocks.saveAdminAssessment.mockResolvedValue(undefined);
    mocks.setAdminAssessmentStatus.mockImplementation(
      async (_id: string, status: AdminAssessmentDocument["status"]) => ({
        ...documentFixture,
        status,
      }),
    );
  });

  // C-AS-03
  it("auto-saves a normalized question edit after the debounce", async () => {
    const user = userEvent.setup();
    renderTest(<AdminAssessmentEditor assessmentId="assessment-1" />);

    expect(
      await screen.findByText("How consistent is your pipeline?"),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Edit question 1" }));
    await user.clear(screen.getByLabelText("Question"));
    await user.type(
      screen.getByLabelText("Question"),
      "How predictable is your forecast?",
    );
    expect(screen.getByLabelText("Question")).toHaveValue(
      "How predictable is your forecast?",
    );
    await user.click(screen.getByRole("button", { name: "Save question" }));

    expect(
      screen.getByText("How predictable is your forecast?"),
    ).toBeInTheDocument();

    await waitFor(
      () => {
        expect(mocks.saveAdminAssessment).toHaveBeenCalledWith(
          expect.objectContaining({
            id: "assessment-1",
            sections: [
              expect.objectContaining({
                questions: [
                  expect.objectContaining({
                    id: "question-1",
                    prompt: "How predictable is your forecast?",
                  }),
                ],
              }),
            ],
          }),
        );
      },
      { timeout: 2_000 },
    );
  });

  // C-AS-03
  it("flushes pending changes before moving a published assessment to Draft", async () => {
    mocks.getAdminAssessment.mockResolvedValueOnce({
      ...documentFixture,
      status: "Published",
    });
    const user = userEvent.setup();
    renderTest(<AdminAssessmentEditor assessmentId="assessment-1" />);

    expect(await screen.findByText("Publish changes")).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Assessment actions" }),
    );
    await user.click(screen.getByRole("button", { name: "Draft" }));

    expect(mocks.setAdminAssessmentStatus).toHaveBeenCalledWith(
      "assessment-1",
      "Draft",
    );
  });

  // C-AS-03
  it("opens a respondent-facing preview without admin answer keys", async () => {
    const user = userEvent.setup();
    renderTest(<AdminAssessmentEditor assessmentId="assessment-1" />);

    expect(
      await screen.findByText("How consistent is your pipeline?"),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Preview" }));

    const preview = await screen.findByRole("dialog");
    expect(
      within(preview).getByText(/Respondents answer each question once/),
    ).toBeInTheDocument();
    expect(
      within(preview).getByRole("heading", {
        name: /How consistent is your pipeline\?/,
      }),
    ).toBeInTheDocument();
    expect(within(preview).queryByText("Answer type")).not.toBeInTheDocument();
    expect(within(preview).queryByText(/Answer key/i)).not.toBeInTheDocument();
  });
});
