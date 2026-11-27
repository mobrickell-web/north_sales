import { render, type RenderOptions } from "@testing-library/react";
import type { ReactElement } from "react";

/**
 * Shared RTL entry point. Per-spec navigation/router mocks are added only in
 * the specs that need them; do not mock next/navigation globally.
 */
export function renderTest(ui: ReactElement, options?: RenderOptions) {
  return render(ui, options);
}
