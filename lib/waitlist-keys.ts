/** Waitlist keys live in the guest's browser so they can leave the waitlist later (FE-005, SEC-010). */
const STORAGE_KEY = "potluck:waitlist";

export interface StoredWaitlistEntry {
  key: string;
  slotId: string;
}

function read(): Record<string, StoredWaitlistEntry> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
  } catch {
    return {};
  }
}

export const waitlistKeys = {
  get(entryId: string): StoredWaitlistEntry | undefined {
    return read()[entryId];
  },
  all(): Record<string, StoredWaitlistEntry> {
    return read();
  },
  save(entryId: string, entry: StoredWaitlistEntry): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...read(), [entryId]: entry }));
  },
  forget(entryId: string): void {
    const all = read();
    delete all[entryId];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  },
};
