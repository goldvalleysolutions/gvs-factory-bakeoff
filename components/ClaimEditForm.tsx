"use client";

import { useState } from "react";
import { api, ApiError, type Claim } from "@/lib/api-client";
import { Button } from "./Button";
import { Field } from "./Field";

/** Edits the name and dish of the guest's own claim. Used on the event page and the private link page. */
export function ClaimEditForm({
  claim,
  claimKey,
  onSaved,
  onSubmitting,
  onCancel,
}: {
  claim: Claim;
  claimKey: string;
  onSaved: (claim: Claim) => void;
  onSubmitting?: () => void;
  onCancel?: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    onSubmitting?.();
    try {
      const { claim: saved } = await api.updateClaim(claim.id, claimKey, {
        guestName: String(form.get("guestName")),
        dish: String(form.get("dish")),
      });
      setBusy(false);
      onSaved(saved);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't save your changes. Try again.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="stack" aria-label="Edit your claim">
      <div className="row">
        <Field label="Your name" name="guestName" required maxLength={60} defaultValue={claim.guestName} />
        <Field label="What you'll bring" name="dish" required maxLength={100} defaultValue={claim.dish} />
      </div>
      {error && <p className="error-text">{error}</p>}
      <div className="row">
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save changes"}
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
