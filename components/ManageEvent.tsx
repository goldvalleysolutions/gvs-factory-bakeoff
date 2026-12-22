"use client";

import { useState } from "react";
import { api, ApiError, type EventView } from "@/lib/api-client";
import { CATEGORIES } from "@/lib/validation";
import { Panel } from "./Panel";
import { Button } from "./Button";
import { Field, SelectField } from "./Field";
import { CopyLink } from "./CopyLink";
import { Pill } from "./Pill";

export function ManageEvent({ initial, organizerKey }: { initial: EventView; organizerKey: string }) {
  const [view, setView] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const id = initial.event.id;

  const refresh = async () => setView(await api.getEvent(id));

  async function run(action: () => Promise<unknown>) {
    setError(null);
    try {
      await action();
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Try again.");
    }
  }

  // A failed removal usually means the list is stale (e.g. the guest already removed it), so refresh then too (AC7).
  const removeClaim = (claimId: string) =>
    run(async () => {
      try {
        await api.removeClaimAsOrganizer(claimId, organizerKey);
      } catch (err) {
        await refresh().catch(() => undefined);
        throw err;
      }
    });

  return (
    <>
      <h1 className="hero-title">{view.event.title}</h1>
      <p className="hero-sub">Organizer view. Keep this link to yourself.</p>
      {error && <p className="error-text">{error}</p>}

      <Panel title="Share">
        <CopyLink label="Guest link" url={`${typeof window === "undefined" ? "" : window.location.origin}/e/${id}`} />
      </Panel>

      <Panel title="Event details">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            setSaved(false);
            run(async () => {
              await api.updateEvent(id, organizerKey, {
                title: String(form.get("title")),
                location: String(form.get("location") || "") || undefined,
                notes: String(form.get("notes") || "") || undefined,
              });
              setSaved(true);
            });
          }}
        >
          <Field label="Event name" name="title" defaultValue={view.event.title} required maxLength={120} />
          <Field label="Where" name="location" defaultValue={view.event.location ?? ""} maxLength={200} />
          <Field label="Notes for guests" name="notes" defaultValue={view.event.notes ?? ""} maxLength={1000} />
          <div className="row">
            <Button type="submit">Save details</Button>
            {saved && <span className="muted">Saved</span>}
          </div>
        </form>
      </Panel>

      <Panel title="What's needed">
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            const formEl = e.currentTarget;
            const form = new FormData(formEl);
            run(async () => {
              await api.addSlot(id, organizerKey, {
                category: String(form.get("category")),
                label: String(form.get("label")),
                capacity: Number(form.get("capacity")),
              });
              formEl.reset();
            });
          }}
        >
          <SelectField label="Category" name="category" options={CATEGORIES} defaultValue="main" />
          <Field label="What" name="label" required maxLength={80} placeholder="Main dish" />
          <Field label="How many" name="capacity" type="number" min={1} max={50} defaultValue={1} required />
          <div className="field">
            <Button type="submit">Add</Button>
          </div>
        </form>

        {view.slots.map((slot) => (
          <div className="slot-row" key={slot.id} data-testid="manage-slot">
            <div>
              <div className="slot-label">{slot.label}</div>
              <div className="faint">{slot.category}</div>
              {slot.claims.length > 0 && (
                <ul className="claim-list">
                  {slot.claims.map((c) => (
                    <li key={c.id}>
                      {c.guestName}: {c.dish}
                      <Button
                        variant="danger"
                        type="button"
                        aria-label={`Remove ${c.guestName}'s claim`}
                        onClick={() => removeClaim(c.id)}
                      >
                        Remove
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <Pill done={slot.claimed >= slot.capacity}>
              {slot.claimed} of {slot.capacity} claimed
            </Pill>
            <div>
              <Button variant="danger" type="button" onClick={() => run(() => api.removeSlot(id, slot.id, organizerKey))}>
                Remove
              </Button>
            </div>
          </div>
        ))}
      </Panel>
    </>
  );
}
