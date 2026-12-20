import { handle, noContent } from "@/lib/http";
import { organizerKeyFrom, type Params } from "@/lib/route-params";
import { removeSlot } from "@/lib/services/slots";

export const DELETE = handle(async (request: Request, { params }: Params<"id" | "slotId">) => {
  const { id, slotId } = await params;
  removeSlot(id, slotId, organizerKeyFrom(request));
  return noContent();
});
