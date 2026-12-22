import { AppError } from "../errors";
import { keysMatch } from "../keys";
import type { ClaimRow, EventRow } from "../db/types";

/** Throws unless the caller holds this event's organizer key. */
export function assertOrganizer(event: EventRow, key: string | null): void {
  if (!key) throw new AppError("UNAUTHORIZED", "Organizer key required");
  if (!keysMatch(event.organizer_key, key)) throw new AppError("FORBIDDEN", "Not the organizer of this event");
}

export interface ClaimRemovalKeys {
  claimKey?: string | null;
  organizerKey?: string | null;
}

/** Throws unless the caller holds this claim's key or the organizer key of the event that owns it. */
export function assertCanRemoveClaim(claim: ClaimRow, event: EventRow, keys: ClaimRemovalKeys): void {
  const { claimKey, organizerKey } = keys;
  if (!claimKey && !organizerKey) throw new AppError("UNAUTHORIZED", "Claim key or organizer key required");
  if (keysMatch(claim.claim_key, claimKey) || keysMatch(event.organizer_key, organizerKey)) return;
  throw new AppError("FORBIDDEN", "Not your claim");
}
