"use client";

import { useSyncExternalStore } from "react";
import { privateClaimPath } from "@/lib/claim-links";
import { CopyLink } from "./CopyLink";

const noSubscribe = () => () => {};

/** The guest's private edit link with a "keep it private" notice (UI-014). */
export function PrivateClaimLink({ claimId, claimKey, intro }: { claimId: string; claimKey: string; intro?: string }) {
  // The origin only exists in the browser. Reading it this way keeps the server render and hydration identical.
  const origin = useSyncExternalStore(
    noSubscribe,
    () => window.location.origin,
    () => null,
  );
  return (
    <div className="stack">
      <p className="notice">
        {intro ? `${intro} ` : ""}Keep this private link to change or remove your claim from any device. Anyone with it can edit
        your claim.
      </p>
      {origin && <CopyLink label="Your private link" url={`${origin}${privateClaimPath(claimId, claimKey)}`} />}
    </div>
  );
}
