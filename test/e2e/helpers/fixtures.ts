import fs from "node:fs";
import path from "node:path";

import {
  createApprovedClient,
  createEadsRepresentative,
  getAuthSession,
  uniqueEmail,
} from "./auth";

export const E2E_PASSWORD = process.env.E2E_PASSWORD ?? "E2ePassw0rd!";

const FIXTURES_FILE = path.resolve(
  process.env.E2E_SHARED_FIXTURES_FILE ??
    "test-results/e2e-shared-fixtures.json",
);

export type AccountFixture = {
  id: string;
  name: string;
  email: string;
  password: string;
};

type SharedFixtures = {
  leadRepA?: AccountFixture;
  leadRepB?: AccountFixture;
  engagementClientA?: AccountFixture;
  engagementClientB?: AccountFixture;
};

type FixtureKey = keyof SharedFixtures;

function readFixtures(): SharedFixtures {
  try {
    return JSON.parse(fs.readFileSync(FIXTURES_FILE, "utf8")) as SharedFixtures;
  } catch {
    return {};
  }
}

function writeFixtures(fixtures: SharedFixtures) {
  fs.mkdirSync(path.dirname(FIXTURES_FILE), { recursive: true });
  fs.writeFileSync(FIXTURES_FILE, JSON.stringify(fixtures, null, 2), "utf8");
}

async function ensureFixture(
  key: FixtureKey,
  create: () => Promise<AccountFixture>,
): Promise<AccountFixture> {
  const fixtures = readFixtures();
  if (fixtures[key]) return fixtures[key];

  const fixture = await create();
  fixtures[key] = fixture;
  writeFixtures(fixtures);
  return fixture;
}

export function ensureLeadRepA() {
  return ensureFixture("leadRepA", async () => {
    const name = "E2E Lead Rep A";
    const email = uniqueEmail("e-ld-rep-a");
    const created = await createEadsRepresentative({
      name,
      email,
      password: E2E_PASSWORD,
    });
    return { id: created.id, name, email, password: E2E_PASSWORD };
  });
}

export function ensureLeadRepB() {
  return ensureFixture("leadRepB", async () => {
    const name = "E2E Lead Rep B";
    const email = uniqueEmail("e-ld-rep-b");
    const created = await createEadsRepresentative({
      name,
      email,
      password: E2E_PASSWORD,
    });
    return { id: created.id, name, email, password: E2E_PASSWORD };
  });
}

export function ensureEngagementClientA() {
  return ensureFixture("engagementClientA", async () => {
    const name = "E2E Engagement Client A";
    const email = uniqueEmail("e-en-client-a");
    const created = await createApprovedClient({
      name,
      email,
      password: E2E_PASSWORD,
    });
    return { id: created.id, name, email, password: E2E_PASSWORD };
  });
}

export function ensureEngagementClientB() {
  return ensureFixture("engagementClientB", async () => {
    const name = "E2E Engagement Client B";
    const email = uniqueEmail("e-en-client-b");
    const created = await createApprovedClient({
      name,
      email,
      password: E2E_PASSWORD,
    });
    return { id: created.id, name, email, password: E2E_PASSWORD };
  });
}

export function getRepSession(fixture: AccountFixture) {
  return getAuthSession(`rep:${fixture.email}`, {
    email: fixture.email,
    password: fixture.password,
    category: "EXECUTIVE_ACCOUNT_DEVELOPMENT_SPECIALIST",
  });
}

export function getClientSession(fixture: AccountFixture) {
  return getAuthSession(`client:${fixture.email}`, {
    email: fixture.email,
    password: fixture.password,
    category: "CLIENT",
  });
}
