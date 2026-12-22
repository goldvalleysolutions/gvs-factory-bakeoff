/** Next.js passes dynamic route params as a promise. */
export type Params<T extends string> = { params: Promise<Record<T, string>> };

export function organizerKeyFrom(request: Request): string | null {
  return request.headers.get("x-organizer-key");
}

export function claimKeyFrom(request: Request): string | null {
  return request.headers.get("x-claim-key");
}

export function waitlistKeyFrom(request: Request): string | null {
  return request.headers.get("x-waitlist-key");
}
