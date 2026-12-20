import { outboxRepo } from "./db/outbox-repo";

export interface Email {
  to: string;
  subject: string;
  body: string;
}

/**
 * Sends an email. Potluck has no mail provider yet: every message goes to the outbox table,
 * which tests read through GET /api/test-hooks/outbox.
 */
export function sendEmail(email: Email): void {
  outboxRepo.insert({ ...email, createdAt: new Date().toISOString() });
}

export function publicBaseUrl(): string {
  return process.env.PUBLIC_BASE_URL ?? "http://localhost:3000";
}
