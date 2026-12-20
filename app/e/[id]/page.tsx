import { notFound } from "next/navigation";
import { findEventView } from "@/lib/services/events";
import { EventBoard } from "@/components/EventBoard";

export const dynamic = "force-dynamic";

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const view = findEventView(id);
  if (!view) notFound();
  return <EventBoard initial={view} />;
}
