import { handle, json, readJson } from "@/lib/http";
import { organizerKeyFrom, type Params } from "@/lib/route-params";
import { createSlotSchema } from "@/lib/validation";
import { addSlot } from "@/lib/services/slots";

export const POST = handle(async (request: Request, { params }: Params<"id">) => {
  const { id } = await params;
  const input = createSlotSchema.parse(await readJson(request));
  const slot = addSlot(id, organizerKeyFrom(request), input);
  return json({ slot: { id: slot.id, category: slot.category, label: slot.label, capacity: slot.capacity } }, 201);
});
