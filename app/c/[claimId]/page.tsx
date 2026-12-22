import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { findOwnedClaimView } from "@/lib/services/claims";
import { ClaimEditor } from "@/components/ClaimEditor";

export const dynamic = "force-dynamic";

// The key is in this page's URL: keep it out of Referer headers and search engines.
export const metadata: Metadata = {
  title: "Your claim · Potluck",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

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
  const view = claimKey ? findOwnedClaimView(claimId, claimKey) : null;
  if (!view || !claimKey) notFound();
  return <ClaimEditor claim={view.claim} claimKey={claimKey} event={view.event} slotLabel={view.slotLabel} />;
}
