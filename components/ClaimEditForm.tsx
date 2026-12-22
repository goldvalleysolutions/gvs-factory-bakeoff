"use client";

import { useState } from "react";
import { api, ApiError, type Claim } from "@/lib/api-client";
import { Button } from "./Button";
import { Field } from "./Field";

/** Changes the name or dish on a claim the guest holds the key for. */
export function ClaimEditForm({
  claim,
  claimKey,
  onSaved,
  onCancel,
  children,
}: {
  claim: Claim;
  claimKey: string;
  onSaved: (claim: Claim) => void;
  onCancel?: () => void;
  children?: React.ReactNode;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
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
    <form onSubmit={onSubmit} className="panel" aria-label="Edit your claim">
      <div className="row">
        <Field label="Your name" name="guestName" defaultValue={claim.guestName} required maxLength={60} />
        <Field label="What you'll bring" name="dish" defaultValue={claim.dish} required maxLength={100} />
      </div>
      {children}
      {error && <p className="error-text">{error}</p>}
      <div className="row">
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save"}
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
