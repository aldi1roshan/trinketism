import type { Metadata } from "next";
import { saveContactSettings, savePosSettings } from "@/actions/admin";
import { QrisImage } from "@/components/dashboard/image-manager";
import { Card, PageHeader } from "@/components/dashboard/ui";
import { ActionForm, Checkbox, Input, Textarea } from "@/components/ui/form";
import { requireOwner } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  await requireOwner();
  const db = await createClient();
  const { data: s } = await db.from("business_settings").select("*").single().throwOnError();
  const qris = s.qris_image_path ? (await db.storage.from("business").createSignedUrl(s.qris_image_path, 3600)).data?.signedUrl ?? null : null;
  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card title="Customer contact">
          <ActionForm action={saveContactSettings} submitLabel="Save contact settings">
            <Input name="whatsapp_number" label="WhatsApp number" optional type="tel" defaultValue={s.whatsapp_number ? `+${s.whatsapp_number}` : ""} hint="Inquiry buttons appear on the website once this is set." />
            <Textarea name="whatsapp_template" label="Inquiry message" defaultValue={s.whatsapp_template} maxLength={500} hint="{product}, {price} and {url} are filled in for each product." />
            <Input name="instagram_handle" label="Instagram username" optional defaultValue={s.instagram_handle ? `@${s.instagram_handle}` : ""} />
          </ActionForm>
        </Card>
        <div className="space-y-5">
          <Card title="QRIS code"><QrisImage url={qris} /></Card>
          <Card title="Point of sale">
            <ActionForm action={savePosSettings} submitLabel="Save point of sale settings">
              <Input name="qris_merchant_name" label="QRIS merchant name" optional defaultValue={s.qris_merchant_name ?? ""} maxLength={80} hint="Shown under the code so customers can check it." />
              <Input name="receipt_footer" label="Receipt message" optional defaultValue={s.receipt_footer} maxLength={200} />
              <Checkbox name="staff_can_cancel_own" label="Staff can cancel their own sales on the same day" hint="When off, only owners can cancel. Refunds are always owner-only." defaultChecked={s.staff_can_cancel_own} />
            </ActionForm>
          </Card>
        </div>
      </div>
    </>
  );
}
