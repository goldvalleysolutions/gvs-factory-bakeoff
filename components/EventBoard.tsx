"use client";

import { useEffect, useState } from "react";
import { api, type EventView, type Slot } from "@/lib/api-client";
import { claimKeys, waitlistKeys } from "@/lib/claim-keys";
import { privateClaimPath } from "@/lib/claim-links";
import { CATEGORIES } from "@/lib/validation";
import { formatWhen } from "@/lib/format";
import { Panel } from "./Panel";
import { Pill } from "./Pill";
import { Button } from "./Button";
import { ClaimForm, type SignUpDone } from "./ClaimForm";
import { CopyLink } from "./CopyLink";

export function EventBoard({ initial }: { initial: EventView }) {
  const [view, setView] = useState(initial);
  const [openSlot, setOpenSlot] = useState<string | null>(null);
  // Claim id → claim key, for the claims this browser made or opened (FE-005).
  const [mine, setMine] = useState<Map<string, string>>(new Map());
  // The private link for a claim made just now. Kept in memory only, so it's shown once.
  const [justClaimed, setJustClaimed] = useState<{ claimId: string; url: string } | null>(null);
  // Slot id → this browser's waitlist entry on it (FE-005).
  const [waitingHere, setWaitingHere] = useState<Map<string, { entryId: string; key: string }>>(new Map());
  // A "this slot is already covered" message for the slot whose sign-up lost the race.
  const [fullNotice, setFullNotice] = useState<{ slotId: string; message: string } | null>(null);

  const refresh = async () => setView(await api.getEvent(initial.event.id));

  useEffect(() => {
    // Reconcile this browser's waitlist entries with the public view first (plan T3):
    // an entry that is now a claim was promoted, so its key becomes a claim key (brief Q4);
    // an entry whose slot is gone, or whose slot has nobody waiting, is no longer waiting.
    const here = new Map<string, { entryId: string; key: string }>();
    for (const [entryId, entry] of Object.entries(waitlistKeys.all())) {
      const slot = view.slots.find((s) => s.id === entry.slotId);
      if (slot?.claims.some((c) => c.id === entryId)) {
        claimKeys.save(entryId, entry.key);
        waitlistKeys.forget(entryId);
      } else if (!slot || slot.waiting === 0) {
        waitlistKeys.forget(entryId);
      } else {
        here.set(slot.id, { entryId, key: entry.key });
      }
    }
    const owned = new Map<string, string>();
    for (const claim of view.slots.flatMap((s) => s.claims)) {
      const key = claimKeys.get(claim.id);
      if (key) owned.set(claim.id, key);
    }
    // Claim keys live in localStorage, which only exists in the browser.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMine(owned);
    setWaitingHere(here);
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

  async function leaveWaitlist(entryId: string, key: string) {
    await api.leaveWaitlist(entryId, key);
    waitlistKeys.forget(entryId);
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
                waitingHere={waitingHere.get(slot.id)}
                fullNotice={fullNotice?.slotId === slot.id ? fullNotice.message : null}
                onOpen={() => {
                  setFullNotice(null);
                  setOpenSlot(slot.id);
                }}
                onClose={() => setOpenSlot(null)}
                onClaimed={async (result: SignUpDone) => {
                  setOpenSlot(null);
                  if (result.kind === "claim") {
                    setJustClaimed({
                      claimId: result.claimId,
                      url: `${window.location.origin}${privateClaimPath(result.claimId, result.claimKey)}`,
                    });
                  }
                  await refresh();
                }}
                onFull={async (message: string) => {
                  setOpenSlot(null);
                  setFullNotice({ slotId: slot.id, message });
                  await refresh();
                }}
                onLeave={leaveWaitlist}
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
  waitingHere,
  fullNotice,
  onOpen,
  onClose,
  onClaimed,
  onFull,
  onLeave,
  onRemove,
}: {
  slot: Slot;
  mine: Map<string, string>;
  open: boolean;
  waitingHere: { entryId: string; key: string } | undefined;
  fullNotice: string | null;
  onOpen: () => void;
  onClose: () => void;
  onClaimed: (result: SignUpDone) => void;
  onFull: (message: string) => void;
  onLeave: (entryId: string, key: string) => void;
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
        <div className="pill-row">
          <Pill done={full}>
            {slot.claimed} of {slot.capacity} claimed
          </Pill>
          {slot.waiting > 0 && <Pill>{slot.waiting} waiting</Pill>}
        </div>
        <div>
          {waitingHere ? (
            <div className="stack">
              <span className="muted">You&apos;re on the waitlist.</span>
              <div>
                <Button variant="danger" type="button" onClick={() => onLeave(waitingHere.entryId, waitingHere.key)}>
                  Leave the waitlist
                </Button>
              </div>
            </div>
          ) : (
            !open && (
              <Button type="button" variant="ghost" onClick={onOpen}>
                {full ? "Join the waitlist" : "I'll bring this"}
              </Button>
            )
          )}
        </div>
      </div>
      {fullNotice && <p className="error-text">{fullNotice} You can join the waitlist instead.</p>}
      {open && <ClaimForm slotId={slot.id} waitlist={full} onDone={onClaimed} onFull={onFull} onCancel={onClose} />}
    </div>
  );
}
