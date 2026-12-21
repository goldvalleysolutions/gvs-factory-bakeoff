import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { findClaimForEdit } from "@/lib/services/claims";
import { ClaimEditor } from "@/components/ClaimEditor";

export const dynamic = "force-dynamic";

/** The URL carries the claim key: never send it on as a referrer, and keep the page out of search indexes. */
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
  const found = findClaimForEdit(claimId, claimKey);
  if (!claimKey || !found) notFound();
  return <ClaimEditor initial={found} claimKey={claimKey} />;
}
