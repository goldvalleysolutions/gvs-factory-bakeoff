import { handle, json, readJson } from "@/lib/http";
import { organizerKeyFrom, type Params } from "@/lib/route-params";
import { updateEventSchema } from "@/lib/validation";
import { getEventView, updateEvent } from "@/lib/services/events";

export const GET = handle(async (_request: Request, { params }: Params<"id">) => {
  const { id } = await params;
  return json(getEventView(id));
});

export const PATCH = handle(async (request: Request, { params }: Params<"id">) => {
  const { id } = await params;
  const input = updateEventSchema.parse(await readJson(request));
  return json({ event: updateEvent(id, organizerKeyFrom(request), input) });
});
