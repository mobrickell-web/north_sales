import { describe, expect, it } from "vitest";

import { cn } from "@/lib/utils";

// Phase 0 foundation smoke only. U-FN-01 will be expanded into the full
// lib/utils.spec.ts during Phase 1.
describe("Phase 0 foundation smoke", () => {
  it("resolves the @ alias and runs Tailwind class merging", () => {
    expect(cn("px-2", "px-4")).toBe("px-4");
    expect(cn("text-sm", "text-lg")).toBe("text-lg");
  });
});
