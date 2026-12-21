"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/api-client";
import { claimKeys, waitlistKeys } from "@/lib/claim-keys";
import { Button } from "./Button";
import { Field } from "./Field";

export type SignUpDone = { kind: "claim"; claimId: string; claimKey: string } | { kind: "waitlist" };

/** Signs up for a slot, or joins its waitlist when `waitlist` is set (email then required). */
export function ClaimForm({
  slotId,
  waitlist = false,
  onDone,
  onFull,
  onCancel,
}: {
  slotId: string;
  waitlist?: boolean;
  onDone: (result: SignUpDone) => void;
  onFull: (message: string) => void;
  onCancel: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const input = {
      guestName: String(form.get("guestName")),
      dish: String(form.get("dish")),
      email: String(form.get("email") || "") || undefined,
    };
    setBusy(true);
    setError(null);
    try {
      if (waitlist) {
        const result = await api.joinWaitlist(slotId, { ...input, email: input.email ?? "" });
        if ("waitlistKey" in result) {
          waitlistKeys.save(result.waitlistEntry.id, { key: result.waitlistKey, slotId });
          onDone({ kind: "waitlist" });
          return;
        }
        // A spot opened up meanwhile, so this became a normal claim (brief Q1).
        claimKeys.save(result.claim.id, result.claimKey);
        onDone({ kind: "claim", claimId: result.claim.id, claimKey: result.claimKey });
        return;
      }
      const { claim, claimKey } = await api.claimSlot(slotId, input);
      claimKeys.save(claim.id, claimKey);
      onDone({ kind: "claim", claimId: claim.id, claimKey });
    } catch (err) {
      if (err instanceof ApiError && err.code === "SLOT_FULL") {
        onFull(err.message);
        return;
      }
      setError(err instanceof ApiError ? err.message : "Couldn't save your claim. Try again.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="panel" aria-label={waitlist ? "Join the waitlist" : "Claim this slot"}>
      <div className="row">
        <Field label="Your name" name="guestName" required maxLength={60} />
        <Field label="What you'll bring" name="dish" required maxLength={100} />
        {waitlist ? (
          <Field label="Email (we'll tell you if a spot opens)" name="email" type="email" required />
        ) : (
          <Field label="Email (optional, for a reminder)" name="email" type="email" />
        )}
      </div>
      {error && <p className="error-text">{error}</p>}
      <div className="row">
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : waitlist ? "Join the waitlist" : "Sign me up"}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
