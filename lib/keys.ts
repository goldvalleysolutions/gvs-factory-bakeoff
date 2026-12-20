import crypto from "node:crypto";

export function newId(): string {
  return crypto.randomUUID();
}

/** An unguessable secret for organizer and claim links. */
export function newKey(): string {
  return crypto.randomBytes(24).toString("base64url");
}

/** Constant-time comparison for secrets. */
export function keysMatch(expected: string, given: string | null | undefined): boolean {
  if (!given) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
