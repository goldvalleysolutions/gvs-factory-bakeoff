import { notFound } from "next/navigation";
import { findEventView } from "@/lib/services/events";
import { getWaitlistNames } from "@/lib/services/waitlist";
import { AppError } from "@/lib/errors";
import { ManageEvent, type WaitlistNames } from "@/components/ManageEvent";

export const dynamic = "force-dynamic";

export default async function ManagePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ key?: string }>;
}) {
  const { id } = await params;
  const { key } = await searchParams;
  const view = findEventView(id);
  if (!key || !view) notFound();
  return <ManageEvent initial={view} organizerKey={key} initialWaitlist={waitlistFor(id, key)} />;
}

/** Waiting guests' names for the organizer only; a wrong key shows none (brief Q3, AC10). */
function waitlistFor(eventId: string, organizerKey: string): WaitlistNames {
  try {
    return getWaitlistNames(eventId, organizerKey);
  } catch (err) {
    if (err instanceof AppError) return { slots: [] };
    throw err;
  }
}
