import { handle, noContent } from "@/lib/http";
import { waitlistKeyFrom, type Params } from "@/lib/route-params";
import { leaveWaitlist } from "@/lib/services/waitlist";

export const DELETE = handle(async (request: Request, { params }: Params<"entryId">) => {
  const { entryId } = await params;
  leaveWaitlist(entryId, waitlistKeyFrom(request));
  return noContent();
});
