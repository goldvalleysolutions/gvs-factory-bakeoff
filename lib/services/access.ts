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

export interface RemoveClaimKeys {
  claimKey?: string | null;
  organizerKey?: string | null;
}

/** Throws unless the caller holds this claim's key or the organizer key of the claim's own event. */
export function assertCanRemoveClaim(claim: ClaimRow, event: EventRow, keys: RemoveClaimKeys): void {
  if (!keys.claimKey && !keys.organizerKey) {
    throw new AppError("UNAUTHORIZED", "Claim key or organizer key required");
  }
  const isOwner = keysMatch(claim.claim_key, keys.claimKey);
  const isOrganizer = keysMatch(event.organizer_key, keys.organizerKey);
  if (!isOwner && !isOrganizer) throw new AppError("FORBIDDEN", "Not allowed to remove this claim");
}
