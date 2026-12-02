import { rmSync } from "node:fs";
import path from "node:path";

const sessionCacheFile =
  process.env.E2E_SESSION_CACHE_FILE ?? "test-results/e2e-auth-sessions.json";

rmSync(path.resolve(sessionCacheFile), { force: true });
