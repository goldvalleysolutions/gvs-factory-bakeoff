import { AppError } from "../errors";
import { getDb } from "../db/index";
import { keysMatch, newId, newKey } from "../keys";
import { claimsRepo } from "../db/claims-repo";
import { slotsRepo } from "../db/slots-repo";
import { eventsRepo } from "../db/events-repo";
import type { ClaimRow, SlotRow } from "../db/types";
import type { CreateClaimInput, UpdateClaimInput } from "../validation";
import { publicBaseUrl, sendEmail } from "../mailer";
import { assertClaimOwner } from "./access";
import type { PublicClaim } from "./events";
import { joinWaitlist, promoteFromWaitlist, type PublicWaitlistEntry } from "./waitlist";

function toPublicClaim(row: ClaimRow): PublicClaim {
  return { id: row.id, guestName: row.guest_name, dish: row.dish };
}

/** The guest's private link to edit or remove their claim from any device. */
export function claimLink(claimId: string, claimKey: string): string {
  return `${publicBaseUrl()}/c/${claimId}?key=${encodeURIComponent(claimKey)}`;
}

export type ClaimResult = { kind: "claim"; claim: PublicClaim; claimKey: string };
export type WaitlistResult = { kind: "waitlist"; waitlistEntry: PublicWaitlistEntry; waitlistKey: string };

/**
 * Claims a place on a slot. When the slot is full and the guest asked for the waitlist, they join it instead.
 * The claim or waitlist key is returned once, to the guest who made the request.
 */
export function claimSlot(slotId: string, input: CreateClaimInput & { waitlist?: false }): ClaimResult;
export function claimSlot(slotId: string, input: CreateClaimInput): ClaimResult | WaitlistResult;
export function claimSlot(slotId: string, input: CreateClaimInput): ClaimResult | WaitlistResult {
  const db = getDb();
  const result = db.transaction(() => {
    const slot = slotsRepo.findById(slotId);
    if (!slot) throw new AppError("NOT_FOUND", "Slot not found");
    if (claimsRepo.countBySlot(slotId) >= slot.capacity) {
      if (input.waitlist && input.email) {
        return { kind: "waitlist" as const, ...joinWaitlist(slot, { ...input, email: input.email }) };
      }
      throw new AppError("SLOT_FULL", "This slot is already covered");
    }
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
    return { kind: "claim" as const, row, slot };
  })();

  if (result.kind === "waitlist") return result;
  const { row, slot } = result;
  if (row.email) {
    sendEmail({
      to: row.email,
      subject: `You're bringing ${row.dish} to ${eventTitle(slot)}`,
      body:
        `Thanks, ${row.guest_name}! You signed up for "${slot.label}".\n\n` +
        `Event page: ${eventLink(slot)}\n\n` +
        privateLinkLine(row),
    });
  }
  return { kind: "claim", claim: toPublicClaim(row), claimKey: row.claim_key };
}

/** Removes a claim. If guests are waiting for the slot, the first one takes the freed place in the same transaction. */
export function removeClaim(claimId: string, claimKey: string | null): void {
  const { promoted, slot } = getDb().transaction(() => {
    const claim = claimsRepo.findById(claimId);
    if (!claim) throw new AppError("NOT_FOUND", "Claim not found");
    assertClaimOwner(claim, claimKey);
    claimsRepo.delete(claimId);
    const slot = slotsRepo.findById(claim.slot_id);
    return { slot, promoted: slot ? promoteFromWaitlist(slot) : [] };
  })();

  for (const row of promoted) {
    if (!slot || !row.email) continue;
    sendEmail({
      to: row.email,
      subject: `You're in: ${row.dish} for ${eventTitle(slot)}`,
      body:
        `Good news, ${row.guest_name}! A place opened up and you're now signed up for "${slot.label}".\n\n` +
        `Event page: ${eventLink(slot)}\n\n` +
        privateLinkLine(row),
    });
  }
}

function eventTitle(slot: SlotRow): string {
  return eventsRepo.findById(slot.event_id)?.title ?? "the potluck";
}

function eventLink(slot: SlotRow): string {
  return `${publicBaseUrl()}/e/${slot.event_id}`;
}

function privateLinkLine(row: ClaimRow): string {
  return `Changed your mind? Edit or remove your claim here (keep this link private): ${claimLink(row.id, row.claim_key)}`;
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
