"use client";

import { useEffect, useState } from "react";
import { api, ApiError, type Claim } from "@/lib/api-client";
import { claimKeys } from "@/lib/claim-keys";
import { formatWhen } from "@/lib/format";
import { Button } from "./Button";
import { Field } from "./Field";
import { Panel } from "./Panel";

export interface OwnedClaim {
  claim: Claim;
  slot: { label: string };
  event: { id: string; title: string; startsAt: string };
}

/** The private claim page: change the name or dish, or remove the claim. */
export function ClaimEditor({ initial, claimKey }: { initial: OwnedClaim; claimKey: string }) {
  const { event, slot } = initial;
  const [claim, setClaim] = useState(initial.claim);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "removing" | "removed">("idle");
  const [error, setError] = useState<string | null>(null);

  // Opening the private link remembers the key in this browser, so the event page offers Edit here too (FE-005).
  useEffect(() => {
    claimKeys.save(initial.claim.id, claimKey);
  }, [initial.claim.id, claimKey]);

  async function onSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setStatus("saving");
    setError(null);
    try {
      const { claim: updated } = await api.updateClaim(claim.id, claimKey, {
        guestName: String(form.get("guestName")),
        dish: String(form.get("dish")),
      });
      setClaim(updated);
      setStatus("saved");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't save your changes. Try again.");
      setStatus("idle");
    }
  }

  async function onRemove() {
    setStatus("removing");
    setError(null);
    try {
      await api.removeClaim(claim.id, claimKey);
      claimKeys.forget(claim.id);
      setStatus("removed");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't remove your claim. Try again.");
      setStatus("idle");
    }
  }

  const back = (
    <a className="btn btn-ghost" href={`/e/${event.id}`}>
      Back to the event
    </a>
  );

  return (
    <>
      <h1 className="hero-title">{event.title}</h1>
      <p className="hero-sub">{formatWhen(event.startsAt)}</p>
      {status === "removed" ? (
        <Panel title="Your claim is removed.">
          <p className="muted">Thanks for letting everyone know. You can sign up again from the event page.</p>
          {back}
        </Panel>
      ) : (
        <Panel title="Your claim">
          <p className="muted">You signed up for {slot.label}. Change your name or dish here, or remove your claim.</p>
          <form onSubmit={onSave} aria-label="Change your claim">
            <Field label="Your name" name="guestName" required maxLength={60} defaultValue={claim.guestName} />
            <Field label="What you'll bring" name="dish" required maxLength={100} defaultValue={claim.dish} />
            {status === "saved" && <p className="notice">Saved.</p>}
            {error && <p className="error-text">{error}</p>}
            <div className="row">
              <Button type="submit" disabled={status === "saving" || status === "removing"}>
                {status === "saving" ? "Saving…" : "Save changes"}
              </Button>
              <Button type="button" variant="danger" onClick={onRemove} disabled={status === "saving" || status === "removing"}>
                {status === "removing" ? "Removing…" : "Remove my claim"}
              </Button>
              {back}
            </div>
          </form>
        </Panel>
      )}
    </>
  );
}
