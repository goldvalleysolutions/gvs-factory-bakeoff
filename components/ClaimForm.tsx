"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/api-client";
import { claimKeys } from "@/lib/claim-keys";
import { Button } from "./Button";
import { Field } from "./Field";

export function ClaimForm({
  slotId,
  onDone,
  onCancel,
}: {
  slotId: string;
  onDone: (created: { claimId: string; claimKey: string }) => void;
  onCancel: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const { claim, claimKey } = await api.claimSlot(slotId, {
        guestName: String(form.get("guestName")),
        dish: String(form.get("dish")),
        email: String(form.get("email") || "") || undefined,
      });
      claimKeys.save(claim.id, claimKey);
      onDone({ claimId: claim.id, claimKey });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't save your claim. Try again.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="panel" aria-label="Claim this slot">
      <div className="row">
        <Field label="Your name" name="guestName" required maxLength={60} />
        <Field label="What you'll bring" name="dish" required maxLength={100} />
        <Field label="Email (optional, for a reminder)" name="email" type="email" />
      </div>
      {error && <p className="error-text">{error}</p>}
      <div className="row">
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Sign me up"}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
