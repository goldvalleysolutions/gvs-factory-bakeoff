import { AppError } from "../errors";
import { newId } from "../keys";
import { slotsRepo } from "../db/slots-repo";
import type { SlotRow } from "../db/types";
import type { CreateSlotInput } from "../validation";
import { assertOrganizer } from "./access";
import { getEventOrThrow } from "./events";

export interface AddedSlot {
  id: string;
  category: string;
  label: string;
  capacity: number;
}

export function addSlot(eventId: string, organizerKey: string | null, input: CreateSlotInput): AddedSlot {
  const event = getEventOrThrow(eventId);
  assertOrganizer(event, organizerKey);
  const row: SlotRow = {
    id: newId(),
    event_id: eventId,
    category: input.category,
    label: input.label,
    capacity: input.capacity,
    position: slotsRepo.nextPosition(eventId),
    created_at: new Date().toISOString(),
  };
  slotsRepo.insert(row);
  return { id: row.id, category: row.category, label: row.label, capacity: row.capacity };
}

export function removeSlot(eventId: string, slotId: string, organizerKey: string | null): void {
  const event = getEventOrThrow(eventId);
  assertOrganizer(event, organizerKey);
  const slot = slotsRepo.findById(slotId);
  if (!slot || slot.event_id !== eventId) throw new AppError("NOT_FOUND", "Slot not found");
  slotsRepo.delete(slotId);
}
