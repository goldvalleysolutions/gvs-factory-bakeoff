"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/api-client";
import { claimKeys } from "@/lib/claim-keys";
import { waitlistKeys } from "@/lib/waitlist-keys";
import { Button } from "./Button";
import { Field } from "./Field";

/** Claims a slot, or with `waitlist` joins a full slot's waitlist (email required so we can say when a place opens). */
export function ClaimForm({
  slotId,
  waitlist = false,
  onDone,
  onCancel,
}: {
  slotId: string;
  waitlist?: boolean;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const guestName = String(form.get("guestName"));
    const dish = String(form.get("dish"));
    const email = String(form.get("email") || "");
    setBusy(true);
    setError(null);
    try {
      if (waitlist) {
        const result = await api.joinWaitlist(slotId, { guestName, dish, email });
        if ("claim" in result) claimKeys.save(result.claim.id, result.claimKey);
        else waitlistKeys.save(result.waitlistEntry.id, { key: result.waitlistKey, slotId });
      } else {
        const { claim, claimKey } = await api.claimSlot(slotId, { guestName, dish, email: email || undefined });
        claimKeys.save(claim.id, claimKey);
      }
      onDone();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't save your claim. Try again.");
      setBusy(false);
    }
  }

  const submitLabel = waitlist ? (busy ? "Joining…" : "Join the waitlist") : busy ? "Saving…" : "Sign me up";
  return (
    <form onSubmit={onSubmit} className="panel" aria-label={waitlist ? "Join the waitlist" : "Claim this slot"}>
      <div className="row">
        <Field label="Your name" name="guestName" required maxLength={60} />
        <Field label="What you'll bring" name="dish" required maxLength={100} />
        {waitlist ? (
          <Field label="Email (we'll tell you when a place opens)" name="email" type="email" required />
        ) : (
          <Field label="Email (optional, for a reminder)" name="email" type="email" />
        )}
      </div>
      {error && <p className="error-text">{error}</p>}
      <div className="row">
        <Button type="submit" disabled={busy}>
          {submitLabel}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
