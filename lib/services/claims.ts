import { AppError } from "../errors";
import { getDb } from "../db/index";
import { newId, newKey } from "../keys";
import { claimsRepo } from "../db/claims-repo";
import { slotsRepo } from "../db/slots-repo";
import { eventsRepo } from "../db/events-repo";
import type { ClaimRow, WaitlistRow } from "../db/types";
import { waitlistRepo } from "../db/waitlist-repo";
import type { CreateClaimInput, UpdateClaimInput } from "../validation";
import { publicBaseUrl, sendEmail } from "../mailer";
import { assertClaimOwner } from "./access";
import type { PublicClaim } from "./events";
import { privateClaimPath } from "../claim-links";
import { emailPromoted, promoteWaiting } from "./waitlist";


function toPublicClaim(row: ClaimRow): PublicClaim {
  return { id: row.id, guestName: row.guest_name, dish: row.dish };
}

export type SignUpResult =
  | { kind: "claim"; claim: ClaimRow; claimKey: string }
  | { kind: "waitlist"; entry: { id: string; position: number }; waitlistKey: string };

/**
 * Claims a spot, or joins the slot's waitlist when it's full and the guest asked to (`waitlist: true`).
 * A full slot without the flag throws SLOT_FULL. A slot with room always makes a claim (brief Q1).
 * Only a claim sends a confirmation email; joining the waitlist sends none (brief Q2).
 */
export function signUpForSlot(slotId: string, input: CreateClaimInput): SignUpResult {
  const db = getDb();
  const result = db.transaction(() => {
    const slot = slotsRepo.findById(slotId);
    if (!slot) throw new AppError("NOT_FOUND", "Slot not found");
    const now = new Date().toISOString();
    if (claimsRepo.countBySlot(slotId) >= slot.capacity) {
      if (input.waitlist !== true) throw new AppError("SLOT_FULL", "This slot is already covered");
      const entry: WaitlistRow = {
        id: newId(),
        slot_id: slotId,
        guest_name: input.guestName,
        dish: input.dish,
        email: input.email!,
        waitlist_key: newKey(),
        position: waitlistRepo.nextPosition(slotId),
        created_at: now,
      };
      waitlistRepo.insert(entry);
      return { kind: "waitlist" as const, entry, slot };
    }
    const row: ClaimRow = {
      id: newId(),
      slot_id: slotId,
      guest_name: input.guestName,
      dish: input.dish,
      email: input.email ?? null,
      claim_key: newKey(),
      created_at: now,
    };
    claimsRepo.insert(row);
    return { kind: "claim" as const, row, slot };
  })();

  if (result.kind === "waitlist") {
    return {
      kind: "waitlist",
      entry: { id: result.entry.id, position: waitlistRepo.rankOf(result.entry) },
      waitlistKey: result.entry.waitlist_key,
    };
  }

  if (result.row.email) {
    const event = eventsRepo.findById(result.slot.event_id);
    sendEmail({
      to: result.row.email,
      subject: `You're bringing ${result.row.dish} to ${event?.title ?? "the potluck"}`,
      body:
        `Thanks, ${result.row.guest_name}! You signed up for "${result.slot.label}".\n\n` +
        `Event page: ${publicBaseUrl()}/e/${result.slot.event_id}\n\n` +
        `Need to change or remove it? Use your private link: ${publicBaseUrl()}${privateClaimPath(result.row.id, result.row.claim_key)}\n` +
        `Keep it to yourself: anyone with this link can change your claim.`,
    });
  }
  return { kind: "claim", claim: result.row, claimKey: result.row.claim_key };
}

/** Claims a spot, or throws SLOT_FULL. Never joins the waitlist. */
export function claimSlot(slotId: string, input: CreateClaimInput): { claim: ClaimRow; claimKey: string } {
  const result = signUpForSlot(slotId, { ...input, waitlist: false });
  if (result.kind !== "claim") throw new Error("unreachable: claimSlot never joins the waitlist");
  return { claim: result.claim, claimKey: result.claimKey };
}

/** Removes a claim and, in the same transaction, promotes whoever is waiting for the freed spot (BE-008). */
export function removeClaim(claimId: string, claimKey: string | null): void {
  const promoted = getDb().transaction(() => {
    const claim = claimsRepo.findById(claimId);
    if (!claim) throw new AppError("NOT_FOUND", "Claim not found");
    assertClaimOwner(claim, claimKey);
    claimsRepo.delete(claimId);
    return promoteWaiting(claim.slot_id);
  })();
  emailPromoted(promoted);
}

/** Changes the name and/or dish on a claim. Only the claim's own key may do this. Sends no email. */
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
  slot: { label: string };
  event: { id: string; title: string; startsAt: string };
}

/**
 * What the private claim page shows. Returns null for an unknown claim, a missing key or a wrong key,
 * all alike, so the page can't be used to find out which claims exist. Never includes the email or key.
 */
export function findClaimForOwner(claimId: string, claimKey: string | null | undefined): OwnedClaimView | null {
  const claim = claimsRepo.findById(claimId);
  if (!claim) return null;
  try {
    assertClaimOwner(claim, claimKey ?? null);
  } catch (err) {
    if (err instanceof AppError) return null;
    throw err;
  }
  const slot = slotsRepo.findById(claim.slot_id);
  const event = slot ? eventsRepo.findById(slot.event_id) : undefined;
  if (!slot || !event) return null;
  return {
    claim: toPublicClaim(claim),
    slot: { label: slot.label },
    event: { id: event.id, title: event.title, startsAt: event.starts_at },
  };
}
