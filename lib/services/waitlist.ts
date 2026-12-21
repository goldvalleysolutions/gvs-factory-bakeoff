import { AppError } from "../errors";
import { getDb } from "../db/index";
import { claimsRepo } from "../db/claims-repo";
import { slotsRepo } from "../db/slots-repo";
import { eventsRepo } from "../db/events-repo";
import { waitlistRepo } from "../db/waitlist-repo";
import type { ClaimRow, SlotRow } from "../db/types";
import { privateClaimPath } from "../claim-links";
import { publicBaseUrl, sendEmail } from "../mailer";
import { assertOrganizer, assertWaitlistOwner } from "./access";
import { getEventOrThrow } from "./events";

/** Removes a waitlist entry. Only the entry's own key may do this (BE-006). */
export function leaveWaitlist(entryId: string, waitlistKey: string | null): void {
  getDb().transaction(() => {
    const entry = waitlistRepo.findById(entryId);
    if (!entry) throw new AppError("NOT_FOUND", "Waitlist entry not found");
    assertWaitlistOwner(entry, waitlistKey);
    waitlistRepo.delete(entryId);
  })();
}

export interface PromotedClaim {
  claim: ClaimRow;
  slot: SlotRow;
}

/**
 * Fills a slot's free spots from its waitlist, earliest first. Call inside the transaction that freed the spot.
 * The new claim keeps the entry's id and key, so the guest's browser and their link keep working (brief Q4).
 */
export function promoteWaiting(slotId: string): PromotedClaim[] {
  const slot = slotsRepo.findById(slotId);
  if (!slot) return [];
  const promoted: PromotedClaim[] = [];
  let entry = waitlistRepo.first(slotId);
  while (entry && claimsRepo.countBySlot(slotId) < slot.capacity) {
    const claim: ClaimRow = {
      id: entry.id,
      slot_id: slotId,
      guest_name: entry.guest_name,
      dish: entry.dish,
      email: entry.email,
      claim_key: entry.waitlist_key,
      created_at: new Date().toISOString(),
    };
    waitlistRepo.delete(entry.id);
    claimsRepo.insert(claim);
    promoted.push({ claim, slot });
    entry = waitlistRepo.first(slotId);
  }
  return promoted;
}

/** Tells each promoted guest they're in, with their private claim link (BE-009). Send after the transaction commits. */
export function emailPromoted(promoted: PromotedClaim[]): void {
  for (const { claim, slot } of promoted) {
    if (!claim.email) continue;
    const event = eventsRepo.findById(slot.event_id);
    sendEmail({
      to: claim.email,
      subject: `You're in: ${claim.dish} for ${event?.title ?? "the potluck"}`,
      body:
        `Good news, ${claim.guest_name}! A spot opened up for "${slot.label}", and it's yours.\n\n` +
        `Event page: ${publicBaseUrl()}/e/${slot.event_id}\n\n` +
        `Need to change or remove it? Use your private link: ${publicBaseUrl()}${privateClaimPath(claim.id, claim.claim_key)}\n` +
        `Keep it to yourself: anyone with this link can change your claim.`,
    });
  }
}

/** Who's waiting, by name only, for the organizer (brief Q3). Never emails, keys or entry ids. */
export function getWaitlistNames(eventId: string, organizerKey: string | null): { slots: { slotId: string; names: string[] }[] } {
  const event = getEventOrThrow(eventId);
  assertOrganizer(event, organizerKey);
  const slots = slotsRepo.listByEvent(eventId);
  const rows = waitlistRepo.listNamesBySlotIds(slots.map((s) => s.id));
  return {
    slots: slots
      .map((s) => ({ slotId: s.id, names: rows.filter((r) => r.slot_id === s.id).map((r) => r.guest_name) }))
      .filter((s) => s.names.length > 0),
  };
}
