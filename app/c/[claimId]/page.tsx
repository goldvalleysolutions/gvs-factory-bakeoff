import type { Metadata } from "next";
import { findClaimForOwner } from "@/lib/services/claims";
import { ClaimEditor } from "@/components/ClaimEditor";
import { Panel } from "@/components/Panel";

export const dynamic = "force-dynamic";

// The claim key is in this page's URL (ID-003): never send it on as a referrer.
export const metadata: Metadata = { title: "Your claim · Potluck", referrer: "no-referrer" };

export default async function ClaimPage({
  params,
  searchParams,
}: {
  params: Promise<{ claimId: string }>;
  searchParams: Promise<{ key?: string | string[] }>;
}) {
  const { claimId } = await params;
  const { key } = await searchParams;
  const claimKey = typeof key === "string" ? key : null;
  const view = findClaimForOwner(claimId, claimKey);
  if (!view || !claimKey) {
    return (
      <Panel title="This link doesn't work">
        <p className="muted flush">
          Check you copied the whole link. If it still doesn&apos;t work, ask the organizer for help, or sign up again from
          the event page.
        </p>
      </Panel>
    );
  }
  return <ClaimEditor initial={view} claimKey={claimKey} />;
}
