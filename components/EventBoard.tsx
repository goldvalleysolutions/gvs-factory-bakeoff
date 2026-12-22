"use client";

import { useEffect, useState } from "react";
import { api, ApiError, type Claim, type EventView, type Slot } from "@/lib/api-client";
import { claimKeys } from "@/lib/claim-keys";
import { CATEGORIES } from "@/lib/validation";
import { formatWhen } from "@/lib/format";
import { Panel } from "./Panel";
import { Pill } from "./Pill";
import { Button } from "./Button";
import { ClaimForm } from "./ClaimForm";
import { ClaimEditForm } from "./ClaimEditForm";
import { CopyLink } from "./CopyLink";

export function EventBoard({ initial }: { initial: EventView }) {
  const [view, setView] = useState(initial);
  const [openSlot, setOpenSlot] = useState<string | null>(null);
  const [mine, setMine] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState<{ slotId: string; message: string } | null>(null);

  const refresh = async () => setView(await api.getEvent(initial.event.id));

  useEffect(() => {
    const ids = view.slots.flatMap((s) => s.claims.map((c) => c.id)).filter((id) => claimKeys.get(id));
    // Claim keys live in localStorage, which only exists in the browser.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMine(new Set(ids));
  }, [view]);

  async function removeClaim(slotId: string, claimId: string) {
    const key = claimKeys.get(claimId);
    setRemoveError(null);
    if (!key) {
      // Keys are only forgotten on removal, so another tab removed this claim already.
      setRemoveError({ slotId, message: "That claim was already removed." });
      await refresh();
      return;
    }
    try {
      await api.removeClaim(claimId, key);
    } catch (err) {
      setRemoveError({ slotId, message: err instanceof ApiError ? err.message : "Couldn't remove your claim. Try again." });
      if (!(err instanceof ApiError && err.code === "NOT_FOUND")) return;
    }
    claimKeys.forget(claimId);
    if (editing === claimId) setEditing(null);
    await refresh();
  }

  const { event, slots } = view;
  const byCategory = CATEGORIES.map((c) => ({ category: c, slots: slots.filter((s) => s.category === c) })).filter(
    (g) => g.slots.length > 0,
  );

  return (
    <>
      <h1 className="hero-title">{event.title}</h1>
      <p className="hero-sub">
        {formatWhen(event.startsAt)}
        {event.location ? ` · ${event.location}` : ""}
      </p>
      {event.notes && (
        <Panel>
          <p className="muted flush">
            {event.notes}
          </p>
        </Panel>
      )}
      <Panel title="What's needed">
        {slots.length === 0 && <p className="muted">The organizer hasn&apos;t added anything yet.</p>}
        {byCategory.map((group) => (
          <div key={group.category}>
            <h3 className="category-title">{group.category}</h3>
            {group.slots.map((slot) => (
              <SlotRow
                key={slot.id}
                slot={slot}
                mine={mine}
                open={openSlot === slot.id}
                onOpen={() => setOpenSlot(slot.id)}
                onClose={() => setOpenSlot(null)}
                onClaimed={async () => {
                  setOpenSlot(null);
                  await refresh();
                }}
                onRemove={(claimId) => removeClaim(slot.id, claimId)}
                removeError={removeError?.slotId === slot.id ? removeError.message : null}
                editing={editing}
                onEdit={setEditing}
                onEdited={async () => {
                  setEditing(null);
                  await refresh();
                }}
              />
            ))}
          </div>
        ))}
      </Panel>
    </>
  );
}

function SlotRow({
  slot,
  mine,
  open,
  onOpen,
  onClose,
  onClaimed,
  onRemove,
  removeError,
  editing,
  onEdit,
  onEdited,
}: {
  slot: Slot;
  mine: Set<string>;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onClaimed: () => void;
  onRemove: (claimId: string) => void;
  removeError: string | null;
  editing: string | null;
  onEdit: (claimId: string | null) => void;
  onEdited: () => void;
}) {
  const full = slot.claimed >= slot.capacity;
  const editingClaim = slot.claims.find((c) => c.id === editing && mine.has(c.id));
  return (
    <div data-testid="slot" data-slot-id={slot.id}>
      <div className="slot-row">
        <div>
          <div className="slot-label">{slot.label}</div>
          {slot.claims.length > 0 && (
            <ul className="claim-list">
              {slot.claims.map((c) => (
                <li key={c.id} data-claim-id={c.id}>
                  {c.guestName}: {c.dish}
                  {mine.has(c.id) && editing !== c.id && (
                    <Button variant="ghost" type="button" onClick={() => onEdit(c.id)}>
                      Edit
                    </Button>
                  )}
                  {mine.has(c.id) && (
                    <Button variant="danger" type="button" onClick={() => onRemove(c.id)}>
                      Remove my claim
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <Pill done={full}>
            {slot.claimed} of {slot.capacity} claimed
          </Pill>
        </div>
        <div>
          {!full && !open && (
            <Button type="button" variant="ghost" onClick={onOpen}>
              I&apos;ll bring this
            </Button>
          )}
        </div>
      </div>
      {removeError && <p className="error-text">{removeError}</p>}
      {editingClaim && <EditPanel claim={editingClaim} onSaved={onEdited} onCancel={() => onEdit(null)} />}
      {open && <ClaimForm slotId={slot.id} onDone={onClaimed} onCancel={onClose} />}
    </div>
  );
}

function EditPanel({ claim, onSaved, onCancel }: { claim: Claim; onSaved: () => void; onCancel: () => void }) {
  const key = claimKeys.get(claim.id);
  if (!key) return null;
  const link = `${window.location.origin}/c/${claim.id}?key=${encodeURIComponent(key)}`;
  return (
    <ClaimEditForm key={claim.id} claim={claim} claimKey={key} onSaved={onSaved} onCancel={onCancel}>
      <CopyLink label="Your private link" url={link} />
      <p className="faint">Open this link on any device to change or remove your claim. Keep it to yourself.</p>
    </ClaimEditForm>
  );
}
