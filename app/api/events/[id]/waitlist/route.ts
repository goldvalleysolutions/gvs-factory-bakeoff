import { handle, json } from "@/lib/http";
import { organizerKeyFrom, type Params } from "@/lib/route-params";
import { getWaitlistNames } from "@/lib/services/waitlist";

/** Organizer only: who's waiting on each slot, by name only. */
export const GET = handle(async (request: Request, { params }: Params<"id">) => {
  const { id } = await params;
  return json(getWaitlistNames(id, organizerKeyFrom(request)));
});
