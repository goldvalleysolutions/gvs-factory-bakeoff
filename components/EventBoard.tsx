"use client";

import { useEffect, useState } from "react";
import { api, type EventView, type Slot } from "@/lib/api-client";
import { claimKeys } from "@/lib/claim-keys";
import { privateClaimPath } from "@/lib/claim-links";
import { CATEGORIES } from "@/lib/validation";
import { formatWhen } from "@/lib/format";
import { Panel } from "./Panel";
import { Pill } from "./Pill";
import { Button } from "./Button";
import { ClaimForm } from "./ClaimForm";
import { CopyLink } from "./CopyLink";

export function EventBoard({ initial }: { initial: EventView }) {
  const [view, setView] = useState(initial);
  const [openSlot, setOpenSlot] = useState<string | null>(null);
  // Claim id → claim key, for the claims this browser made or opened (FE-005).
  const [mine, setMine] = useState<Map<string, string>>(new Map());
  // The private link for a claim made just now. Kept in memory only, so it's shown once.
  const [justClaimed, setJustClaimed] = useState<{ claimId: string; url: string } | null>(null);

  const refresh = async () => setView(await api.getEvent(initial.event.id));

  useEffect(() => {
    const owned = new Map<string, string>();
    for (const claim of view.slots.flatMap((s) => s.claims)) {
      const key = claimKeys.get(claim.id);
      if (key) owned.set(claim.id, key);
    }
    // Claim keys live in localStorage, which only exists in the browser.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMine(owned);
  }, [view]);

  async function removeClaim(claimId: string) {
    const key = claimKeys.get(claimId);
    if (!key) return;
    await api.removeClaim(claimId, key);
    // The private link for a removed claim no longer works, so stop showing it.
    setJustClaimed((shown) => (shown?.claimId === claimId ? null : shown));
    claimKeys.forget(claimId);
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
      {justClaimed && (
        <Panel>
          <div className="stack">
            <p className="notice flush">
              You&apos;re signed up. Keep this link: it&apos;s the only way to change or remove your claim from another
              device. Anyone who has it can change your claim, so don&apos;t share it.
            </p>
            <CopyLink label="Your private link" url={justClaimed.url} />
            <div>
              <Button type="button" variant="ghost" onClick={() => setJustClaimed(null)}>
                Done
              </Button>
            </div>
          </div>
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
                onClaimed={async (claimId, claimKey) => {
                  setOpenSlot(null);
                  setJustClaimed({ claimId, url: `${window.location.origin}${privateClaimPath(claimId, claimKey)}` });
                  await refresh();
                }}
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
  onOpen,
  onClose,
  onClaimed,
  onRemove,
}: {
  slot: Slot;
  mine: Map<string, string>;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  onClaimed: (claimId: string, claimKey: string) => void;
  onRemove: (claimId: string) => void;
}) {
  const full = slot.claimed >= slot.capacity;
  return (
    <div data-testid="slot" data-slot-id={slot.id}>
      <div className="slot-row">
        <div>
          <div className="slot-label">{slot.label}</div>
          {slot.claims.length > 0 && (
            <ul className="claim-list">
              {slot.claims.map((c) => (
                <li key={c.id}>
                  <span className="claim-text">
                    {c.guestName}: {c.dish}
                  </span>
                  {mine.has(c.id) && (
                    <span className="claim-actions">
                      <a className="btn btn-ghost" href={privateClaimPath(c.id, mine.get(c.id)!)}>
                        Edit
                      </a>
                      <Button variant="danger" type="button" onClick={() => onRemove(c.id)}>
                        Remove my claim
                      </Button>
                    </span>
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
    </div>
  );
}
