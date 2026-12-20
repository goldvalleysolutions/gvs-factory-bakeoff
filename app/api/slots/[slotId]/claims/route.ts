import { handle, json, readJson } from "@/lib/http";
import type { Params } from "@/lib/route-params";
import { createClaimSchema } from "@/lib/validation";
import { claimSlot } from "@/lib/services/claims";

export const POST = handle(async (request: Request, { params }: Params<"slotId">) => {
  const { slotId } = await params;
  const input = createClaimSchema.parse(await readJson(request));
  const { claim, claimKey } = claimSlot(slotId, input);
  return json({ claim: { id: claim.id, guestName: claim.guest_name, dish: claim.dish }, claimKey }, 201);
});
