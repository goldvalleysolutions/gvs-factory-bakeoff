/** Claim keys live in the guest's browser so they can remove their own claim later (FE-005). */
const STORAGE_KEY = "potluck:claims";

function read(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
  } catch {
    return {};
  }
}

export const claimKeys = {
  get(claimId: string): string | undefined {
    return read()[claimId];
  },
  save(claimId: string, key: string): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...read(), [claimId]: key }));
  },
  forget(claimId: string): void {
    const all = read();
    delete all[claimId];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  },
};

/** Waitlist keys live in the browser that joined, with the slot they're for (FE-005). */
const WAITLIST_STORAGE_KEY = "potluck:waitlist";

export interface StoredWaitlistEntry {
  key: string;
  slotId: string;
}

function readWaitlist(): Record<string, StoredWaitlistEntry> {
  try {
    return JSON.parse(localStorage.getItem(WAITLIST_STORAGE_KEY) ?? "{}");
  } catch {
    return {};
  }
}

export const waitlistKeys = {
  all(): Record<string, StoredWaitlistEntry> {
    return readWaitlist();
  },
  save(entryId: string, entry: StoredWaitlistEntry): void {
    localStorage.setItem(WAITLIST_STORAGE_KEY, JSON.stringify({ ...readWaitlist(), [entryId]: entry }));
  },
  forget(entryId: string): void {
    const all = readWaitlist();
    delete all[entryId];
    localStorage.setItem(WAITLIST_STORAGE_KEY, JSON.stringify(all));
  },
};
