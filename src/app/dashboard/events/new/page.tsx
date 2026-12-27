import type { Metadata } from "next";
import { EventForm } from "@/components/dashboard/event-form";
import { Card, PageHeader } from "@/components/dashboard/ui";
import { requireOwner } from "@/lib/auth";

export const metadata: Metadata = { title: "Add event" };

export default async function NewEventPage() {
  await requireOwner();
  return (
    <div className="max-w-3xl">
      <PageHeader title="Add event" back={{ href: "/dashboard/events", label: "Events" }} />
      <Card><EventForm /></Card>
    </div>
  );
}
