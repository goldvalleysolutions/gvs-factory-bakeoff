import { handle, json, readJson } from "@/lib/http";
import { organizerKeyFrom, type Params } from "@/lib/route-params";
import { createSlotSchema } from "@/lib/validation";
import { addSlot } from "@/lib/services/slots";

export const POST = handle(async (request: Request, { params }: Params<"id">) => {
  const { id } = await params;
  const input = createSlotSchema.parse(await readJson(request));
  return json({ slot: addSlot(id, organizerKeyFrom(request), input) }, 201);
});
