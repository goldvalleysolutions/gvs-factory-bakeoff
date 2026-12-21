import { beforeEach, describe, expect, it } from "vitest";
import { useFreshTestDb } from "@/lib/db/index";
import { createEvent, getEventView, updateEvent } from "@/lib/services/events";
import { addSlot, removeSlot } from "@/lib/services/slots";
import { claimSlot } from "@/lib/services/claims";
import { AppError } from "@/lib/errors";

beforeEach(() => {
  useFreshTestDb();
});

describe("events", () => {
  it("creates an event and returns an organizer key", () => {
    const { event, organizerKey } = createEvent({ title: "Friendsgiving", startsAt: "2026-11-26" });
    expect(event.title).toBe("Friendsgiving");
    expect(organizerKey.length).toBeGreaterThan(20);
  });

  it("only lets the organizer edit the event", () => {
    const { event, organizerKey } = createEvent({ title: "Picnic", startsAt: "2026-06-01" });
    expect(() => updateEvent(event.id, "wrong", { title: "Hacked" })).toThrow(AppError);
    expect(updateEvent(event.id, organizerKey, { title: "Big picnic" }).title).toBe("Big picnic");
  });

  it("never exposes keys in the public view", () => {
    const { event, organizerKey } = createEvent({ title: "Picnic", startsAt: "2026-06-01" });
    addSlot(event.id, organizerKey, { category: "main", label: "Main", capacity: 2 });
    const view = JSON.stringify(getEventView(event.id));
    expect(view).not.toContain(organizerKey);
    expect(view).not.toContain("organizer_key");
  });

  it("only lets the organizer add or remove slots (R3)", () => {
    const { event, organizerKey } = createEvent({ title: "Picnic", startsAt: "2026-06-01" });
    const input = { category: "main", label: "Main", capacity: 2 } as const;
    const slot = addSlot(event.id, organizerKey, input);
    const forbidden = expect.objectContaining({ code: "FORBIDDEN" });
    const unauthorized = expect.objectContaining({ code: "UNAUTHORIZED" });

    expect(() => addSlot(event.id, "wrong", input)).toThrow(forbidden);
    expect(() => addSlot(event.id, null, input)).toThrow(unauthorized);
    expect(() => removeSlot(event.id, slot.id, "wrong")).toThrow(forbidden);
    expect(() => removeSlot(event.id, slot.id, null)).toThrow(unauthorized);
    expect(getEventView(event.id).slots).toHaveLength(1);

    removeSlot(event.id, slot.id, organizerKey);
    expect(getEventView(event.id).slots).toHaveLength(0);
  });

  it("never exposes claim keys or guest emails in the public view (R8)", () => {
    const { event, organizerKey } = createEvent({ title: "Picnic", startsAt: "2026-06-01" });
    const slot = addSlot(event.id, organizerKey, { category: "main", label: "Main", capacity: 2 });
    const { claimKey } = claimSlot(slot.id, { guestName: "Ana", dish: "Pie", email: "ana@example.com" });
    const view = JSON.stringify(getEventView(event.id));
    expect(view).toContain("Ana");
    expect(view).not.toContain(organizerKey);
    expect(view).not.toContain(claimKey);
    expect(view).not.toContain("claim_key");
    expect(view).not.toContain("ana@example.com");
  });
});
