import { AppError } from "../errors";
import { getDb } from "../db/index";
import { newId, newKey } from "../keys";
import { claimsRepo } from "../db/claims-repo";
import { slotsRepo } from "../db/slots-repo";
import { eventsRepo } from "../db/events-repo";
import type { ClaimRow } from "../db/types";
import type { CreateClaimInput } from "../validation";
import { publicBaseUrl, sendEmail } from "../mailer";
import { assertClaimOwner } from "./access";
import type { PublicClaim } from "./events";

/** Claims a place on a slot. The claim key is returned once, to the guest who made the claim. */
export function claimSlot(slotId: string, input: CreateClaimInput): { claim: PublicClaim; claimKey: string } {
  const db = getDb();
  const result = db.transaction(() => {
    const slot = slotsRepo.findById(slotId);
    if (!slot) throw new AppError("NOT_FOUND", "Slot not found");
    if (claimsRepo.countBySlot(slotId) >= slot.capacity) throw new AppError("SLOT_FULL", "This slot is already covered");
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
  })();

  if (result.row.email) {
    const event = eventsRepo.findById(result.slot.event_id);
    sendEmail({
      to: result.row.email,
      subject: `You're bringing ${result.row.dish} to ${event?.title ?? "the potluck"}`,
      body: `Thanks, ${result.row.guest_name}! You signed up for "${result.slot.label}".\n\nEvent page: ${publicBaseUrl()}/e/${result.slot.event_id}`,
    });
  }
  const { row } = result;
  return { claim: { id: row.id, guestName: row.guest_name, dish: row.dish }, claimKey: row.claim_key };
}

export function removeClaim(claimId: string, claimKey: string | null): void {
  getDb().transaction(() => {
    const claim = claimsRepo.findById(claimId);
    if (!claim) throw new AppError("NOT_FOUND", "Claim not found");
    assertClaimOwner(claim, claimKey);
    claimsRepo.delete(claimId);
  })();
}
