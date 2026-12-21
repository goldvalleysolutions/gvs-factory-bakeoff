"use client";

import { privateClaimLink } from "@/lib/claim-links";
import { CopyLink } from "./CopyLink";

/** The guest's private edit link with a "keep it private" notice (UI-014). */
export function PrivateClaimLink({ claimId, claimKey, intro }: { claimId: string; claimKey: string; intro?: string }) {
  return (
    <div className="stack">
      <p className="notice">
        {intro ? `${intro} ` : ""}Keep this private link to change or remove your claim from any device. Anyone with it can edit
        your claim.
      </p>
      <CopyLink label="Your private link" url={privateClaimLink(claimId, claimKey)} />
    </div>
  );
}
