import { handle, json, readJson } from "@/lib/http";
import type { Params } from "@/lib/route-params";
import { createClaimSchema } from "@/lib/validation";
import { claimSlot } from "@/lib/services/claims";

/** 201 { claim, claimKey } for a claim; 202 { waitlistEntry, waitlistKey } for a place on a full slot's waitlist. */
export const POST = handle(async (request: Request, { params }: Params<"slotId">) => {
  const { slotId } = await params;
  const input = createClaimSchema.parse(await readJson(request));
  const { kind, ...body } = claimSlot(slotId, input);
  return json(body, kind === "waitlist" ? 202 : 201);
});
