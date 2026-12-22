"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, ApiError, type Claim } from "@/lib/api-client";
import { claimKeys } from "@/lib/claim-keys";
import { Button } from "./Button";
import { ClaimEditForm } from "./ClaimEditForm";
import { Panel } from "./Panel";

/** The private edit page: change or remove one claim from any device that has its link. */
export function ClaimEditor({
  claim,
  claimKey,
  event,
  slotLabel,
}: {
  claim: Claim;
  claimKey: string;
  event: { id: string; title: string };
  slotLabel: string;
}) {
  const router = useRouter();
  const [saved, setSaved] = useState(false);
  const [removed, setRemoved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The server checked this key, so this browser can now manage the claim from the event page too (FE-005).
  useEffect(() => {
    claimKeys.save(claim.id, claimKey);
  }, [claim.id, claimKey]);

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      await api.removeClaim(claim.id, claimKey);
      claimKeys.forget(claim.id);
      setRemoved(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't remove your claim. Try again.");
      setBusy(false);
    }
  }

  return (
    <>
      <h1 className="hero-title">{event.title}</h1>
      <p className="hero-sub">{slotLabel}</p>
      {removed ? (
        <Panel>
          <div className="stack">
            <p className="notice flush">Your claim is removed.</p>
            <Link href={`/e/${event.id}`}>Back to the event</Link>
          </div>
        </Panel>
      ) : (
        <Panel title="Your claim">
          <p className="muted">
            {claim.guestName}: {claim.dish}
          </p>
          {saved && <p className="notice">Saved.</p>}
          <ClaimEditForm
            claim={claim}
            claimKey={claimKey}
            onSaved={() => {
              setSaved(true);
              router.refresh();
            }}
          />
          <div className="stack">
            {error && <p className="error-text flush">{error}</p>}
            <div className="row">
              <Button variant="danger" type="button" disabled={busy} onClick={remove}>
                Remove my claim
              </Button>
              <Link href={`/e/${event.id}`}>Go to the event</Link>
            </div>
          </div>
        </Panel>
      )}
    </>
  );
}
