"use client";

import { useEffect, useState } from "react";
import { api, ApiError, type Claim, type EventInfo } from "@/lib/api-client";
import { claimKeys } from "@/lib/claim-keys";
import { formatWhen } from "@/lib/format";
import { Panel } from "./Panel";
import { Button } from "./Button";
import { ClaimEditForm } from "./ClaimEditForm";
import { PrivateClaimLink } from "./PrivateClaimLink";

/** The private link page: change or remove one claim from any device. */
export function ClaimEditor({
  initial,
  claimKey,
}: {
  initial: { claim: Claim; event: EventInfo; slotLabel: string };
  claimKey: string;
}) {
  const { event, slotLabel } = initial;
  const [claim, setClaim] = useState(initial.claim);
  const [saved, setSaved] = useState(false);
  const [removed, setRemoved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Remember the claim in this browser too, so the event page offers Edit and Remove here (FE-005).
  useEffect(() => {
    claimKeys.save(initial.claim.id, claimKey);
  }, [initial.claim.id, claimKey]);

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
      <p className="hero-sub">
        {formatWhen(event.startsAt)}
        {event.location ? ` · ${event.location}` : ""}
      </p>
      {removed ? (
        <Panel title="Claim removed">
          <div className="stack">
            <p className="muted flush">Your claim was removed.</p>
            <div>
              <a className="btn btn-ghost" href={`/e/${event.id}`}>
                Back to the event
              </a>
            </div>
          </div>
        </Panel>
      ) : (
        <Panel title={`Your claim: ${slotLabel}`}>
          <div className="stack">
            <ClaimEditForm
              claim={claim}
              claimKey={claimKey}
              onSubmitting={() => setSaved(false)}
              onSaved={(next) => {
                setClaim(next);
                setSaved(true);
              }}
            />
            {saved && <span className="muted">Saved</span>}
            {error && <p className="error-text">{error}</p>}
            <div className="row">
              <Button variant="danger" type="button" disabled={busy} onClick={remove}>
                {busy ? "Removing…" : "Remove my claim"}
              </Button>
              <a className="btn btn-ghost" href={`/e/${event.id}`}>
                See the event
              </a>
            </div>
            <PrivateClaimLink claimId={claim.id} claimKey={claimKey} />
          </div>
        </Panel>
      )}
    </>
  );
}
