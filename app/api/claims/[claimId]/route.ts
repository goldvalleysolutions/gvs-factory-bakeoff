import { handle, noContent } from "@/lib/http";
import { claimKeyFrom, type Params } from "@/lib/route-params";
import { removeClaim } from "@/lib/services/claims";

export const DELETE = handle(async (request: Request, { params }: Params<"claimId">) => {
  const { claimId } = await params;
  removeClaim(claimId, { claimKey: claimKeyFrom(request) });
  return noContent();
});
