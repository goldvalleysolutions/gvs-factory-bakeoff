import { AppError } from "../errors";
import { keysMatch } from "../keys";
import type { ClaimRow, EventRow, WaitlistEntryRow } from "../db/types";

/** Throws unless the caller holds this event's organizer key. */
export function assertOrganizer(event: EventRow, key: string | null): void {
  if (!key) throw new AppError("UNAUTHORIZED", "Organizer key required");
  if (!keysMatch(event.organizer_key, key)) throw new AppError("FORBIDDEN", "Not the organizer of this event");
}

/** Throws unless the caller holds this claim's key. */
export function assertClaimOwner(claim: ClaimRow, key: string | null): void {
  if (!key) throw new AppError("UNAUTHORIZED", "Claim key required");
  if (!keysMatch(claim.claim_key, key)) throw new AppError("FORBIDDEN", "Not your claim");
}

/** Throws unless the caller holds this waitlist entry's key. */
export function assertWaitlistOwner(entry: WaitlistEntryRow, key: string | null): void {
  if (!key) throw new AppError("UNAUTHORIZED", "Waitlist key required");
  if (!keysMatch(entry.waitlist_key, key)) throw new AppError("FORBIDDEN", "Not your place on the waitlist");
}
