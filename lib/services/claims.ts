import { AppError } from "../errors";
import { getDb } from "../db/index";
import { keysMatch, newId, newKey } from "../keys";
import { claimsRepo } from "../db/claims-repo";
import { slotsRepo } from "../db/slots-repo";
import { eventsRepo } from "../db/events-repo";
import type { ClaimRow } from "../db/types";
import type { CreateClaimInput, UpdateClaimInput } from "../validation";
import { publicBaseUrl, sendEmail } from "../mailer";
import { assertClaimOwner } from "./access";
import { toPublicEvent, type PublicClaim, type PublicEvent } from "./events";

function toPublicClaim(row: ClaimRow): PublicClaim {
  return { id: row.id, guestName: row.guest_name, dish: row.dish };
}

/** The guest's private edit link. It carries the claim key, so it is only ever shown or sent to that guest (SEC-002 exception). */
export function privateClaimUrl(claimId: string, claimKey: string): string {
  return `${publicBaseUrl()}/c/${encodeURIComponent(claimId)}?key=${encodeURIComponent(claimKey)}`;
}

export function claimSlot(slotId: string, input: CreateClaimInput): { claim: ClaimRow; claimKey: string } {
  const db = getDb();
  const result = db.transaction(() => {
    const slot = slotsRepo.findById(slotId);
    if (!slot) throw new AppError("NOT_FOUND", "Slot not found");
    if (slot.claimed_count >= slot.capacity) throw new AppError("SLOT_FULL", "This slot is already covered");
    const row: ClaimRow = {
      id: newId(),
      slot_id: slotId,
      guest_name: input.guestName,
      dish: input.dish,
      email: input.email ?? null,
      claim_key: newKey(),
      created_at: new Date().toISOString(),
    };
    claimsRepo.insert(row);
    return { row, slot };
  }).immediate();

  if (result.row.email) {
    const event = eventsRepo.findById(result.slot.event_id);
    sendEmail({
      to: result.row.email,
      subject: `You're bringing ${result.row.dish} to ${event?.title ?? "the potluck"}`,
      body:
        `Thanks, ${result.row.guest_name}! You signed up for "${result.slot.label}".\n\n` +
        `Event page: ${publicBaseUrl()}/e/${result.slot.event_id}\n\n` +
        `Changed your mind? Edit or remove your claim here (keep this link private): ${privateClaimUrl(result.row.id, result.row.claim_key)}`,
    });
  }
  return { claim: result.row, claimKey: result.row.claim_key };
}

export function removeClaim(claimId: string, claimKey: string | null): void {
  const claim = claimsRepo.findById(claimId);
  if (!claim) throw new AppError("NOT_FOUND", "Claim not found");
  assertClaimOwner(claim, claimKey);
  claimsRepo.delete(claimId);
}

export function updateClaim(claimId: string, claimKey: string | null, input: UpdateClaimInput): PublicClaim {
  const claim = claimsRepo.findById(claimId);
  if (!claim) throw new AppError("NOT_FOUND", "Claim not found");
  assertClaimOwner(claim, claimKey);
  claimsRepo.update(claimId, { guest_name: input.guestName, dish: input.dish });
  return toPublicClaim(claimsRepo.findById(claimId)!);
}

/**
 * What the private edit page shows. Returns null for an unknown claim or a missing or wrong key,
 * so a bad link never reveals whether the claim exists.
 */
export function findClaimForEdit(
  claimId: string,
  claimKey: string | null | undefined,
): { claim: PublicClaim; event: PublicEvent; slotLabel: string } | null {
  const claim = claimsRepo.findById(claimId);
  if (!claim || !keysMatch(claim.claim_key, claimKey)) return null;
  const slot = slotsRepo.findById(claim.slot_id);
  const event = slot ? eventsRepo.findById(slot.event_id) : undefined;
  if (!slot || !event) return null;
  return { claim: toPublicClaim(claim), event: toPublicEvent(event), slotLabel: slot.label };
}
