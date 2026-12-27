import { saveEvent } from "@/actions/events";
import { ActionForm, Checkbox, Input, Textarea } from "@/components/ui/form";

export type EventValues = { id: string; name: string; location: string; booth: string | null; starts_on: string; ends_on: string; is_public: boolean; notes: string };

export function EventForm({ event }: { event?: EventValues }) {
  return (
    <ActionForm action={saveEvent} submitLabel={event ? "Save event" : "Create event"}>
      <input type="hidden" name="id" value={event?.id ?? ""} />
      <Input name="name" label="Event name" defaultValue={event?.name} maxLength={120} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Input name="location" label="Location" defaultValue={event?.location} maxLength={200} />
        <Input name="booth" label="Booth" optional defaultValue={event?.booth ?? ""} maxLength={60} />
        <Input name="starts_on" label="First day" type="date" defaultValue={event?.starts_on} />
        <Input name="ends_on" label="Last day" type="date" defaultValue={event?.ends_on} />
      </div>
      <Textarea name="notes" label="Internal notes" optional defaultValue={event?.notes} maxLength={2000} hint="Never shown on the website." />
      <Checkbox name="is_public" label="Announce on the website" hint="Shows the name, dates, location and booth in “Find our booth”." defaultChecked={event?.is_public} />
    </ActionForm>
  );
}
