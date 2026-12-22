import { AppError } from "../errors";
import { getDb } from "../db/index";
import { newId, newKey } from "../keys";
import { claimsRepo } from "../db/claims-repo";
import { slotsRepo } from "../db/slots-repo";
import { eventsRepo } from "../db/events-repo";
import type { ClaimRow } from "../db/types";
import type { CreateClaimInput } from "../validation";
import { publicBaseUrl, sendEmail } from "../mailer";
import { assertCanRemoveClaim, type ClaimRemovalKeys } from "./access";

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
    slotsRepo.incrementClaimed(slotId);
    return { row, slot };
  })();

  if (result.row.email) {
    const event = eventsRepo.findById(result.slot.event_id);
    sendEmail({
      to: result.row.email,
      subject: `You're bringing ${result.row.dish} to ${event?.title ?? "the potluck"}`,
      body: `Thanks, ${result.row.guest_name}! You signed up for "${result.slot.label}".\n\nEvent page: ${publicBaseUrl()}/e/${result.slot.event_id}`,
    });
  }
  return { claim: result.row, claimKey: result.row.claim_key };
}

/** Removes a claim for its guest (claim key) or for the organizer of the event that owns it (organizer key). */
export function removeClaim(claimId: string, keys: ClaimRemovalKeys): void {
  const claim = claimsRepo.findById(claimId);
  if (!claim) throw new AppError("NOT_FOUND", "Claim not found");
  const slot = slotsRepo.findById(claim.slot_id);
  const event = slot && eventsRepo.findById(slot.event_id);
  if (!event) throw new AppError("NOT_FOUND", "Claim not found");
  assertCanRemoveClaim(claim, event, keys);
  getDb().transaction(() => {
    claimsRepo.delete(claimId);
    slotsRepo.decrementClaimed(claim.slot_id);
  })();
}
