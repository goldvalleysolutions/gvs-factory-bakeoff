import { AppError } from "../errors";
import { newId, newKey } from "../keys";
import { eventsRepo } from "../db/events-repo";
import { slotsRepo } from "../db/slots-repo";
import { claimsRepo } from "../db/claims-repo";
import { waitlistRepo } from "../db/waitlist-repo";
import type { EventRow } from "../db/types";
import type { CreateEventInput, UpdateEventInput } from "../validation";
import { assertOrganizer } from "./access";

export interface PublicClaim {
  id: string;
  guestName: string;
  dish: string;
}

export interface PublicSlot {
  id: string;
  category: string;
  label: string;
  capacity: number;
  claimed: number;
  claims: PublicClaim[];
  /** How many guests wait for a place. Only the count is public, never who. */
  waiting: number;
}

export interface PublicEvent {
  id: string;
  title: string;
  startsAt: string;
  location: string | null;
  notes: string | null;
}

export function toPublicEvent(row: EventRow): PublicEvent {
  return { id: row.id, title: row.title, startsAt: row.starts_at, location: row.location, notes: row.notes };
}

export function getEventOrThrow(id: string): EventRow {
  const event = eventsRepo.findById(id);
  if (!event) throw new AppError("NOT_FOUND", "Event not found");
  return event;
}

export function createEvent(input: CreateEventInput): { event: PublicEvent; organizerKey: string } {
  const row: EventRow = {
    id: newId(),
    title: input.title,
    starts_at: input.startsAt,
    location: input.location ?? null,
    notes: input.notes ?? null,
    organizer_key: newKey(),
    created_at: new Date().toISOString(),
  };
  eventsRepo.insert(row);
  return { event: toPublicEvent(row), organizerKey: row.organizer_key };
}

export function updateEvent(id: string, organizerKey: string | null, input: UpdateEventInput): PublicEvent {
  const event = getEventOrThrow(id);
  assertOrganizer(event, organizerKey);
  eventsRepo.update(id, {
    title: input.title,
    starts_at: input.startsAt,
    location: input.location,
    notes: input.notes,
  });
  return toPublicEvent(getEventOrThrow(id));
}

/** The public view of an event: no keys, no emails. */
export function getEventView(id: string): { event: PublicEvent; slots: PublicSlot[] } {
  const event = getEventOrThrow(id);
  const slots = slotsRepo.listByEvent(id);
  const slotIds = slots.map((s) => s.id);
  const claims = claimsRepo.listBySlotIds(slotIds);
  const waiting = waitlistRepo.countBySlotIds(slotIds);
  return {
    event: toPublicEvent(event),
    slots: slots.map((s) => {
      // The count is the list's length (BE-025), so the two can never disagree.
      const slotClaims = claims
        .filter((c) => c.slot_id === s.id)
        .map((c) => ({ id: c.id, guestName: c.guest_name, dish: c.dish }));
      return {
        id: s.id,
        category: s.category,
        label: s.label,
        capacity: s.capacity,
        claimed: slotClaims.length,
        claims: slotClaims,
        waiting: waiting.get(s.id) ?? 0,
      };
    }),
  };
}

/** Like getEventView, but returns null for an unknown event so pages can render a 404. */
export function findEventView(id: string): ReturnType<typeof getEventView> | null {
  try {
    return getEventView(id);
  } catch (err) {
    if (err instanceof AppError && err.code === "NOT_FOUND") return null;
    throw err;
  }
}
