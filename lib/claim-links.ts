/** The guest's private link for one claim (ID-003: only ever shown or sent to that guest). Safe for client and server. */
export function privateClaimPath(claimId: string, claimKey: string): string {
  return `/c/${encodeURIComponent(claimId)}?key=${encodeURIComponent(claimKey)}`;
}
