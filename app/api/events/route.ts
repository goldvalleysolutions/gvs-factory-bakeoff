import { handle, json, readJson } from "@/lib/http";
import { createEventSchema } from "@/lib/validation";
import { createEvent } from "@/lib/services/events";

export const POST = handle(async (request: Request) => {
  const input = createEventSchema.parse(await readJson(request));
  return json(createEvent(input), 201);
});
