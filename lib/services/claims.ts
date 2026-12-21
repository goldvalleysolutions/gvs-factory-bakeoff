import { AppError } from "../errors";
import { getDb } from "../db/index";
import { newId, newKey } from "../keys";
import { claimsRepo } from "../db/claims-repo";
import { slotsRepo } from "../db/slots-repo";
import { eventsRepo } from "../db/events-repo";
import type { ClaimRow } from "../db/types";
import type { CreateClaimInput, UpdateClaimInput } from "../validation";
import { publicBaseUrl, sendEmail } from "../mailer";
import { assertClaimOwner } from "./access";
import type { PublicClaim } from "./events";

/** The guest's private link for one claim (ID-003: only ever shown or sent to that guest). */
export function privateClaimPath(claimId: string, claimKey: string): string {
  return `/c/${encodeURIComponent(claimId)}?key=${encodeURIComponent(claimKey)}`;
}

function toPublicClaim(row: ClaimRow): PublicClaim {
  return { id: row.id, guestName: row.guest_name, dish: row.dish };
}

export function claimSlot(slotId: string, input: CreateClaimInput): { claim: ClaimRow; claimKey: string } {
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
        `Need to change or remove it? Use your private link: ${publicBaseUrl()}${privateClaimPath(result.row.id, result.row.claim_key)}\n` +
        `Keep it to yourself: anyone with this link can change your claim.`,
    });
  }
  return { claim: result.row, claimKey: result.row.claim_key };
}

export function removeClaim(claimId: string, claimKey: string | null): void {
  getDb().transaction(() => {
    const claim = claimsRepo.findById(claimId);
    if (!claim) throw new AppError("NOT_FOUND", "Claim not found");
    assertClaimOwner(claim, claimKey);
    claimsRepo.delete(claimId);
  })();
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
