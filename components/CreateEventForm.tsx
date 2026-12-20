"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/api-client";
import { Button } from "./Button";
import { Field } from "./Field";
import { CopyLink } from "./CopyLink";

export function CreateEventForm() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<{ id: string; organizerKey: string } | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const local = String(form.get("startsAt"));
      const { event, organizerKey } = await api.createEvent({
        title: String(form.get("title")),
        startsAt: new Date(local).toISOString(),
        location: String(form.get("location") || "") || undefined,
        notes: String(form.get("notes") || "") || undefined,
      });
      setCreated({ id: event.id, organizerKey });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't create the event. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (created) {
    const origin = window.location.origin;
    const manageUrl = `${origin}/e/${created.id}/manage?key=${created.organizerKey}`;
    return (
      <div className="stack">
        <p className="notice">Your potluck is ready. Keep the organizer link private: it&apos;s the only way to edit the event.</p>
        <CopyLink label="Share with guests" url={`${origin}/e/${created.id}`} />
        <CopyLink label="Organizer link (private)" url={manageUrl} />
        <div>
          <a className="btn btn-primary" href={manageUrl}>
            Add what&apos;s needed
          </a>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit}>
      <Field label="Event name" name="title" required maxLength={120} placeholder="Friendsgiving 2026" />
      <Field label="When" name="startsAt" type="datetime-local" required />
      <Field label="Where" name="location" maxLength={200} placeholder="Mike's backyard" />
      <Field label="Notes for guests" name="notes" maxLength={1000} placeholder="Grill is available" />
      {error && <p className="error-text">{error}</p>}
      <Button type="submit" disabled={busy}>
        {busy ? "Creating…" : "Create potluck"}
      </Button>
    </form>
  );
}
