import { describe, expect, it } from "vitest";

import { cn } from "./utils";

describe("cn", () => {
  // U-FN-01
  it("lets the last conflicting Tailwind class win", () => {
    expect(cn("px-2", "px-4")).toBe("px-4");
    expect(cn("text-sm", "text-lg")).toBe("text-lg");
  });

  // U-FN-01
  it("drops falsy values and preserves non-conflicting classes", () => {
    expect(
      cn("flex", false && "hidden", null, [
        "items-center",
        { "mt-2": true, "mt-4": false },
      ]),
    ).toBe("flex items-center mt-2");
  });
});
