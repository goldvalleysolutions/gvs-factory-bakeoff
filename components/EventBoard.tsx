"use client";

import { useEffect, useState } from "react";
import { api, type EventView, type Slot } from "@/lib/api-client";
import { claimKeys } from "@/lib/claim-keys";
import { CATEGORIES } from "@/lib/validation";
import { formatWhen } from "@/lib/format";
import { Panel } from "./Panel";
import { Pill } from "./Pill";
import { Button } from "./Button";
import { ClaimForm } from "./ClaimForm";
import { ClaimEditForm } from "./ClaimEditForm";
import { PrivateClaimLink } from "./PrivateClaimLink";

type Created = { slotId: string; claimId: string; claimKey: string };

export function EventBoard({ initial }: { initial: EventView }) {
  const [view, setView] = useState(initial);
  const [openSlot, setOpenSlot] = useState<string | null>(null);
  const [mine, setMine] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<string | null>(null);
  const [created, setCreated] = useState<Created | null>(null);

  const refresh = async () => setView(await api.getEvent(initial.event.id));

  useEffect(() => {
    const ids = view.slots.flatMap((s) => s.claims.map((c) => c.id)).filter((id) => claimKeys.get(id));
    // Claim keys live in localStorage, which only exists in the browser.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMine(new Set(ids));
  }, [view]);

  async function removeClaim(claimId: string) {
    const key = claimKeys.get(claimId);
    if (!key) return;
    await api.removeClaim(claimId, key);
    claimKeys.forget(claimId);
    setCreated((c) => (c?.claimId === claimId ? null : c));
    setEditing((e) => (e === claimId ? null : e));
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
                created={created?.slotId === slot.id ? created : null}
                editing={editing}
                onOpen={() => {
                  setCreated(null);
                  setEditing(null);
                  setOpenSlot(slot.id);
                }}
                onClose={() => setOpenSlot(null)}
                onClaimed={async ({ claimId, claimKey }) => {
                  setOpenSlot(null);
                  setCreated({ slotId: slot.id, claimId, claimKey });
                  await refresh();
                }}
                onEdit={(claimId) => {
                  setCreated(null);
                  setOpenSlot(null);
                  setEditing(claimId);
                }}
                onEditDone={async () => {
                  setEditing(null);
                  await refresh();
                }}
                onEditCancel={() => setEditing(null)}
                onRemove={removeClaim}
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
  created,
  editing,
  onOpen,
  onClose,
  onClaimed,
  onEdit,
  onEditDone,
  onEditCancel,
  onRemove,
}: {
  slot: Slot;
  mine: Set<string>;
  open: boolean;
  created: Created | null;
  editing: string | null;
  onOpen: () => void;
  onClose: () => void;
  onClaimed: (created: { claimId: string; claimKey: string }) => void;
  onEdit: (claimId: string) => void;
  onEditDone: () => void;
  onEditCancel: () => void;
  onRemove: (claimId: string) => void;
}) {
  const full = slot.claimed >= slot.capacity;
  const editingClaim = slot.claims.find((c) => c.id === editing && mine.has(c.id));
  const editingKey = editingClaim ? claimKeys.get(editingClaim.id) : undefined;
  return (
    <div data-testid="slot" data-slot-id={slot.id}>
      <div className="slot-row">
        <div>
          <div className="slot-label">{slot.label}</div>
          {slot.claims.length > 0 && (
            <ul className="claim-list">
              {slot.claims.map((c) => (
                <li key={c.id}>
                  {c.guestName}: {c.dish}
                  {mine.has(c.id) && (
                    <>
                      <Button variant="ghost" type="button" onClick={() => onEdit(c.id)} aria-label={`Edit ${c.guestName}: ${c.dish}`}>
                        Edit
                      </Button>
                      <Button variant="danger" type="button" onClick={() => onRemove(c.id)}>
                        Remove my claim
                      </Button>
                    </>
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
      {open && <ClaimForm slotId={slot.id} onDone={onClaimed} onCancel={onClose} />}
      {created && <PrivateClaimLink claimId={created.claimId} claimKey={created.claimKey} intro="You're signed up!" />}
      {editingClaim && editingKey && (
        <div className="panel stack">
          <ClaimEditForm claim={editingClaim} claimKey={editingKey} onSaved={onEditDone} onCancel={onEditCancel} />
          <PrivateClaimLink claimId={editingClaim.id} claimKey={editingKey} />
        </div>
      )}
    </div>
  );
}
