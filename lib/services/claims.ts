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
import type { PublicClaim } from "./events";

function toPublicClaim(row: ClaimRow): PublicClaim {
  return { id: row.id, guestName: row.guest_name, dish: row.dish };
}

/** The guest's private link to edit or remove their claim from any device. */
export function claimLink(claimId: string, claimKey: string): string {
  return `${publicBaseUrl()}/c/${claimId}?key=${encodeURIComponent(claimKey)}`;
}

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
      body:
        `Thanks, ${result.row.guest_name}! You signed up for "${result.slot.label}".\n\n` +
        `Event page: ${publicBaseUrl()}/e/${result.slot.event_id}\n\n` +
        `Changed your mind? Edit or remove your claim here (keep this link private): ${claimLink(result.row.id, result.row.claim_key)}`,
    });
  }
  const { row } = result;
  return { claim: toPublicClaim(row), claimKey: row.claim_key };
}

export function removeClaim(claimId: string, claimKey: string | null): void {
  getDb().transaction(() => {
    const claim = claimsRepo.findById(claimId);
    if (!claim) throw new AppError("NOT_FOUND", "Claim not found");
    assertClaimOwner(claim, claimKey);
    claimsRepo.delete(claimId);
  })();
}

/** Changes the name or dish on a claim. Only the guest holding the claim key may do this. */
export function updateClaim(claimId: string, claimKey: string | null, input: UpdateClaimInput): PublicClaim {
  return getDb().transaction(() => {
    const claim = claimsRepo.findById(claimId);
    if (!claim) throw new AppError("NOT_FOUND", "Claim not found");
    assertClaimOwner(claim, claimKey);
    claimsRepo.update(claimId, { guest_name: input.guestName, dish: input.dish });
    return toPublicClaim(claimsRepo.findById(claimId)!);
  })();
}

export interface OwnedClaimView {
  claim: PublicClaim;
  event: { id: string; title: string };
  slotLabel: string;
}

/** The private edit page's data, or null when the claim is unknown or the key is missing or wrong. */
export function findOwnedClaimView(claimId: string, claimKey: string | null | undefined): OwnedClaimView | null {
  const claim = claimsRepo.findById(claimId);
  if (!claim || !keysMatch(claim.claim_key, claimKey)) return null;
  const slot = slotsRepo.findById(claim.slot_id);
  const event = slot ? eventsRepo.findById(slot.event_id) : undefined;
  if (!slot || !event) return null;
  return { claim: toPublicClaim(claim), event: { id: event.id, title: event.title }, slotLabel: slot.label };
}
