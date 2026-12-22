import { AppError } from "../errors";
import { getDb } from "../db/index";
import { newId, newKey } from "../keys";
import { claimsRepo } from "../db/claims-repo";
import { waitlistRepo } from "../db/waitlist-repo";
import type { ClaimRow, SlotRow } from "../db/types";
import type { CreateClaimInput } from "../validation";
import { assertWaitlistOwner } from "./access";

export interface PublicWaitlistEntry {
  id: string;
  position: number;
}

/**
 * Adds a guest to a full slot's waitlist. Call inside the transaction that found the slot full.
 * The waitlist key is returned once, to the guest who joined.
 */
export function joinWaitlist(
  slot: SlotRow,
  input: CreateClaimInput & { email: string },
): { waitlistEntry: PublicWaitlistEntry; waitlistKey: string } {
  const id = newId();
  const waitlistKey = newKey();
  waitlistRepo.insert({
    id,
    slot_id: slot.id,
    guest_name: input.guestName,
    dish: input.dish,
    email: input.email,
    waitlist_key: waitlistKey,
    created_at: new Date().toISOString(),
  });
  return { waitlistEntry: { id, position: waitlistRepo.positionOf(id) }, waitlistKey };
}

/** Removes a guest from a waitlist. Only the guest holding the waitlist key may do this. */
export function leaveWaitlist(entryId: string, key: string | null): void {
  getDb().transaction(() => {
    const entry = waitlistRepo.findById(entryId);
    if (!entry) throw new AppError("NOT_FOUND", "Waitlist entry not found");
    assertWaitlistOwner(entry, key);
    waitlistRepo.delete(entryId);
  })();
}

/**
 * Fills a slot's free places from its waitlist, first in first out. Call inside the caller's transaction.
 * The claim keeps the entry's id and key, so the guest who joined keeps control of it (spec A3).
 * Returns the new claims so the caller can email them after commit.
 */
export function promoteFromWaitlist(slot: SlotRow): ClaimRow[] {
  const promoted: ClaimRow[] = [];
  while (claimsRepo.countBySlot(slot.id) < slot.capacity) {
    const entry = waitlistRepo.firstBySlot(slot.id);
    if (!entry) break;
    const row: ClaimRow = {
      id: entry.id,
      slot_id: slot.id,
      guest_name: entry.guest_name,
      dish: entry.dish,
      email: entry.email,
      claim_key: entry.waitlist_key,
      created_at: new Date().toISOString(),
    };
    waitlistRepo.delete(entry.id);
    claimsRepo.insert(row);
    promoted.push(row);
  }
  return promoted;
}
