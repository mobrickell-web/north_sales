import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Vite resolves the @/* tsconfig alias natively; the old plugin is deprecated.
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
      // Coverage thresholds are added in Phase 4, not during foundation.
    },
  },
});
