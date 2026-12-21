import { handle, json, noContent, readJson } from "@/lib/http";
import { claimKeyFrom, type Params } from "@/lib/route-params";
import { removeClaim, updateClaim } from "@/lib/services/claims";
import { updateClaimSchema } from "@/lib/validation";

export const PATCH = handle(async (request: Request, { params }: Params<"claimId">) => {
  const { claimId } = await params;
  const input = updateClaimSchema.parse(await readJson(request));
  return json({ claim: updateClaim(claimId, claimKeyFrom(request), input) });
});

export const DELETE = handle(async (request: Request, { params }: Params<"claimId">) => {
  const { claimId } = await params;
  removeClaim(claimId, claimKeyFrom(request));
  return noContent();
});
