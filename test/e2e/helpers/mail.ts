import fs from "node:fs";
import path from "node:path";

import { expect } from "@playwright/test";

export function mailCapturePath() {
  return path.resolve(
    process.env.E2E_MAIL_CAPTURE_FILE ?? "test-results/auth-mail.jsonl",
  );
}

type CapturedMail = { at?: string; message?: string };

function matchingCode(email: string): string | null {
  const file = mailCapturePath();
  if (!fs.existsSync(file)) return null;

  const lines = fs
    .readFileSync(file, "utf8")
    .split("\n")
    .filter(Boolean)
    .reverse();

  for (const line of lines) {
    let entry: CapturedMail;
    try {
      entry = JSON.parse(line) as CapturedMail;
    } catch {
      continue;
    }
    if (!entry.message?.toLowerCase().includes(email.toLowerCase())) continue;
    const match = entry.message.match(/Verification code:\s*(\d{6})/i);
    if (match) return match[1];
  }
  return null;
}

/** Waits for the dry-run-safe local SMTP capture entry for a signup email. */
export async function waitForVerificationCode(
  email: string,
  timeout = 15_000,
): Promise<string> {
  await expect
    .poll(() => matchingCode(email), {
      timeout,
      message: `No verification code captured for ${email}`,
    })
    .not.toBeNull();
  return matchingCode(email)!;
}
