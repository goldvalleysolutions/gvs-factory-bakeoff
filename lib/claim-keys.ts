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
