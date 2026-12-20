import { notFound } from "next/navigation";
import { findEventView } from "@/lib/services/events";
import { ManageEvent } from "@/components/ManageEvent";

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
  return <ManageEvent initial={view} organizerKey={key} />;
}
