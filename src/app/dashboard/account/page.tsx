import type { Metadata } from "next";
import { changePassword } from "@/actions/auth";
import { Card, PageHeader } from "@/components/dashboard/ui";
import { ActionForm, Input } from "@/components/ui/form";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "My account" };

export default async function AccountPage() {
  const user = await requireUser();
  return (
    <div className="max-w-xl">
      <PageHeader title="My account" description={`${user.name}, ${user.email}`} />
      <Card title="Change password">
        <ActionForm action={changePassword} submitLabel="Change password" resetOnSuccess>
          <input type="hidden" name="username" autoComplete="username" value={user.email} readOnly />
          <Input name="current" label="Current password" type="password" autoComplete="current-password" />
          <Input name="password" label="New password" type="password" autoComplete="new-password" hint="At least 8 characters." />
          <Input name="confirm" label="Repeat new password" type="password" autoComplete="new-password" />
        </ActionForm>
      </Card>
    </div>
  );
}
