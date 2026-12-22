/** Browser-side API calls. Every component goes through here, never fetch directly (FE-003). */

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit & { headers?: Record<string, string> } = {}): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "content-type": "application/json", ...init.headers },
  });
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(res.status, body?.error?.code ?? "UNKNOWN", body?.error?.message ?? "Request failed");
  }
  return body as T;
}

export interface Claim {
  id: string;
  guestName: string;
  dish: string;
}

export interface Slot {
  id: string;
  category: string;
  label: string;
  capacity: number;
  claimed: number;
  claims: Claim[];
  /** How many guests wait for a place on this slot. */
  waiting: number;
}

export interface WaitlistEntry {
  id: string;
  position: number;
}

export type ClaimCreated = { claim: Claim; claimKey: string };
export type WaitlistJoined = { waitlistEntry: WaitlistEntry; waitlistKey: string };

export interface EventInfo {
  id: string;
  title: string;
  startsAt: string;
  location: string | null;
  notes: string | null;
}

export interface EventView {
  event: EventInfo;
  slots: Slot[];
}

export const api = {
  createEvent: (input: { title: string; startsAt: string; location?: string; notes?: string }) =>
    request<{ event: EventInfo; organizerKey: string }>("/api/events", { method: "POST", body: JSON.stringify(input) }),

  getEvent: (id: string) => request<EventView>(`/api/events/${id}`),

  updateEvent: (id: string, organizerKey: string, input: Partial<{ title: string; startsAt: string; location: string; notes: string }>) =>
    request<{ event: EventInfo }>(`/api/events/${id}`, {
      method: "PATCH",
      headers: { "x-organizer-key": organizerKey },
      body: JSON.stringify(input),
    }),

  addSlot: (eventId: string, organizerKey: string, input: { category: string; label: string; capacity: number }) =>
    request<{ slot: Slot }>(`/api/events/${eventId}/slots`, {
      method: "POST",
      headers: { "x-organizer-key": organizerKey },
      body: JSON.stringify(input),
    }),

  removeSlot: (eventId: string, slotId: string, organizerKey: string) =>
    request<void>(`/api/events/${eventId}/slots/${slotId}`, { method: "DELETE", headers: { "x-organizer-key": organizerKey } }),

  claimSlot: (slotId: string, input: { guestName: string; dish: string; email?: string }) =>
    request<ClaimCreated>(`/api/slots/${slotId}/claims`, { method: "POST", body: JSON.stringify(input) }),

  /** Joins a full slot's waitlist; if a place opened up meanwhile, the server makes a normal claim instead. */
  joinWaitlist: (slotId: string, input: { guestName: string; dish: string; email: string }) =>
    request<ClaimCreated | WaitlistJoined>(`/api/slots/${slotId}/claims`, {
      method: "POST",
      body: JSON.stringify({ ...input, waitlist: true }),
    }),

  leaveWaitlist: (entryId: string, waitlistKey: string) =>
    request<void>(`/api/waitlist/${entryId}`, { method: "DELETE", headers: { "x-waitlist-key": waitlistKey } }),

  updateClaim: (claimId: string, claimKey: string, input: { guestName?: string; dish?: string }) =>
    request<{ claim: Claim }>(`/api/claims/${claimId}`, {
      method: "PATCH",
      headers: { "x-claim-key": claimKey },
      body: JSON.stringify(input),
    }),

  removeClaim: (claimId: string, claimKey: string) =>
    request<void>(`/api/claims/${claimId}`, { method: "DELETE", headers: { "x-claim-key": claimKey } }),
};
