import { handle, json, readJson } from "@/lib/http";
import type { Params } from "@/lib/route-params";
import { createClaimSchema } from "@/lib/validation";
import { signUpForSlot } from "@/lib/services/claims";

export const POST = handle(async (request: Request, { params }: Params<"slotId">) => {
  const { slotId } = await params;
  const input = createClaimSchema.parse(await readJson(request));
  const result = signUpForSlot(slotId, input);
  if (result.kind === "waitlist") {
    return json({ waitlistEntry: result.entry, waitlistKey: result.waitlistKey }, 202);
  }
  const { claim, claimKey } = result;
  return json({ claim: { id: claim.id, guestName: claim.guest_name, dish: claim.dish }, claimKey }, 201);
});
