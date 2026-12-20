import { beforeEach, describe, expect, it } from "vitest";
import { useFreshTestDb } from "@/lib/db/index";
import { createEvent, getEventView, updateEvent } from "@/lib/services/events";
import { addSlot } from "@/lib/services/slots";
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
});
