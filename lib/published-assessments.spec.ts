import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ASSESSMENT_PATH_TO_SLUG,
  ASSESSMENT_SLUG_TO_PATH,
  CLIENT_FACING_ASSESSMENT_TAG,
  CLIENT_FACING_ASSESSMENT_PATH,
  fetchClientFacingAssessment,
  fetchPublishedAssessment,
  getPathForSlug,
  getSlugForPath,
  type PublishedAssessment,
} from "./published-assessments";
import { errorEnvelope, jsonEnvelope, mockFetch } from "../test/helpers/fetch";

describe("published assessment slug mapping", () => {
  // U-AS-03
  it("maps the client-facing path and legacy slug in both directions", () => {
    expect(getSlugForPath(CLIENT_FACING_ASSESSMENT_PATH)).toBe(
      "sales-alignment",
    );
    expect(getPathForSlug("sales-alignment")).toBe(
      "/sales-alignment-assessment",
    );
    expect(ASSESSMENT_PATH_TO_SLUG[CLIENT_FACING_ASSESSMENT_PATH]).toBe(
      "sales-alignment",
    );
    expect(ASSESSMENT_SLUG_TO_PATH["sales-alignment"]).toBe(
      CLIENT_FACING_ASSESSMENT_PATH,
    );
  });

  // U-AS-03
  it("returns null for unknown paths and slugs", () => {
    expect(getSlugForPath("/unknown-assessment")).toBeNull();
    expect(getSlugForPath("")).toBeNull();
    expect(getPathForSlug("unknown-assessment")).toBeNull();
    expect(getPathForSlug("")).toBeNull();
  });
});

describe("published assessment API client", () => {
  const assessment: PublishedAssessment = {
    id: "assessment-1",
    slug: "sales-alignment",
    title: "Sales Alignment",
    status: "PUBLISHED",
    document: {
      resultText: "Result copy",
      settings: { introduction: "Intro", allowRetake: false },
      sections: [
        {
          id: "section-1",
          title: "Sales Performance",
          questions: [
            {
              id: "q1",
              prompt: "Do you track targets?",
              type: "scale",
              required: true,
            },
          ],
        },
      ],
    },
    publishedAt: "2026-11-01T00:00:00.000Z",
    createdAt: "2026-10-01T00:00:00.000Z",
    updatedAt: "2026-11-01T00:00:00.000Z",
  };

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  // S-AS-01
  it("fetches a published document from the slug endpoint with tag caching", async () => {
    const fetchMock = mockFetch(jsonEnvelope(assessment));

    await expect(fetchPublishedAssessment("sales/alignment")).resolves.toEqual(
      assessment,
    );
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/api/v1/assessments/sales%2Falignment"),
      {
        next: {
          tags: ["assessment:sales/alignment"],
          revalidate: 3600,
        },
      },
    );
  });

  // S-AS-01
  it("returns null for 404 and logs other fetch failures without throwing", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const fetchMock = mockFetch(
      errorEnvelope("Not found", 404),
      errorEnvelope("Unavailable", 503),
    );

    await expect(fetchPublishedAssessment("missing")).resolves.toBeNull();
    await expect(fetchPublishedAssessment("broken")).resolves.toBeNull();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(consoleError).toHaveBeenCalledTimes(1);
  });

  // S-AS-01
  it("fetches the client-primary assessment with no-store caching", async () => {
    const fetchMock = mockFetch(jsonEnvelope(assessment));

    await expect(fetchClientFacingAssessment()).resolves.toEqual(assessment);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/api/v1/assessments/client-primary"),
      {
        cache: "no-store",
        next: { tags: [CLIENT_FACING_ASSESSMENT_TAG] },
      },
    );
  });
});
