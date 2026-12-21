/**
 * The guest's private edit link, relative to the site. It carries the claim key, so it is shown
 * only to that guest, next to a "keep it private" notice (SEC-002 exception, see chat-edit-my-claim).
 */
export function privateClaimPath(claimId: string, claimKey: string): string {
  return `/c/${encodeURIComponent(claimId)}?key=${encodeURIComponent(claimKey)}`;
}
