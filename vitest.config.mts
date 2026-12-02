import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Vitest resolves tsconfig path aliases natively; no extra Vite plugin.
  resolve: { tsconfigPaths: true },
  test: {
    environment: "jsdom",
    setupFiles: ["./test/setup-tests.ts"],
    include: ["**/*.{test,spec}.{ts,tsx}"],
    exclude: ["node_modules/**", ".next/**", "test/e2e/**"],
    clearMocks: true,
    restoreMocks: true,
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "lcov"],
      reportsDirectory: "coverage/unit",
      include: [
        "lib/**/*.ts",
        "hooks/**/*.ts",
        "config/**/*.ts",
        "components/**/*.tsx",
      ],
      exclude: [
        "types/**",
        "**/*.d.ts",
        "lib/fonts.ts",
        "config/site.ts",
        "config/blog.ts",
        "app/**/layout.tsx",
      ],
      // Phase 4 CI floors: no regression below the verified Phase 3 baseline.
      // Contact and health remain explicitly skipped; no contact/health tests
      // are added. E2E does not contribute to this unit coverage table.
      thresholds: {
        statements: 30,
        branches: 24,
        functions: 28,
        lines: 30,
      },
    },
  },
});
