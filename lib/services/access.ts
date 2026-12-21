import { AppError } from "../errors";
import { keysMatch } from "../keys";
import type { ClaimRow, EventRow } from "../db/types";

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

/**
 * Throws unless the caller holds either the organizer key of the event that owns this claim's slot,
 * or this claim's own key (SEC-001: matched to this claim's event, not any event).
 */
export function assertCanRemoveClaim(
  claim: ClaimRow,
  event: EventRow,
  keys: { claimKey?: string | null; organizerKey?: string | null },
): void {
  if (keysMatch(event.organizer_key, keys.organizerKey)) return;
  if (keysMatch(claim.claim_key, keys.claimKey)) return;
  if (!keys.organizerKey && !keys.claimKey) throw new AppError("UNAUTHORIZED", "Organizer key or claim key required");
  throw new AppError("FORBIDDEN", "Not the organizer of this event or the owner of this claim");
}
