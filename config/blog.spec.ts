import { describe, expect, it } from "vitest";

import { blogPosts, getPostExcerpt, type BlogPost } from "./blog";
import { protectedRoutes } from "./protected-routes";

describe("blog config", () => {
  // U-CF-03
  it("uses the first paragraph as the post excerpt", () => {
    expect(getPostExcerpt(blogPosts[0])).toBe(
      "When sales slow down, management usually looks at activity, pipeline movement, and closing results.",
    );
  });

  // U-CF-03
  it("returns an empty excerpt when the first block is not a paragraph", () => {
    const headingFirst = {
      ...blogPosts[0],
      blocks: [
        { type: "heading", text: "Heading first" },
        ...blogPosts[0].blocks,
      ],
    } as unknown as BlogPost;

    expect(getPostExcerpt(headingFirst)).toBe("");
  });

  // U-CF-03
  it("protects auth, admin and token paths while leaving the public home indexable", () => {
    expect(protectedRoutes).toEqual(
      expect.arrayContaining([
        "/login",
        "/signup",
        "/forgot-password",
        "/verification-code",
        "/update-password",
        "/admin",
        "/dashboard",
        "/on-behalf",
        "/assessments",
        "/assessment-results",
      ]),
    );
    expect(protectedRoutes).not.toContain("/");
  });
});
