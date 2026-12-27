import type { Metadata } from "next";
import { createUser, resetPassword, updateUserAccess } from "@/actions/admin";
import { Badge, Card, PageHeader, Table, textLink } from "@/components/dashboard/ui";
import { buttonClass } from "@/components/ui/button";
import { ActionForm, Checkbox, Input, Select } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { requireOwner } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { isAdminConfigured } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Users" };
const RoleSelect = ({ value }: { value?: string }) => (
  <Select name="role" label="Role" defaultValue={value ?? "staff"} hint="Staff can sell and see stock. Owners also see costs, profit and settings.">
    <option value="staff">Staff</option><option value="owner">Owner</option>
  </Select>
);

export default async function UsersPage() {
  const me = await requireOwner();
  const { data: users } = await (await createClient()).from("profiles").select("*").order("is_active", { ascending: false }).order("created_at").throwOnError();
  return (
    <>
      <PageHeader
        title="Users"
        actions={
          <Modal title="Add user" trigger="Add user" triggerClass={buttonClass()}>
            <ActionForm action={createUser} submitLabel="Create account">
              <Input name="full_name" label="Full name" autoComplete="off" hint="Shown on receipts and transactions." maxLength={120} />
              <Input name="email" label="Email" type="email" autoComplete="off" />
              <Input name="password" label="Temporary password" type="text" autoComplete="off" minLength={8} hint="Share it privately. They can change it under My account." />
              <RoleSelect />
            </ActionForm>
          </Modal>
        }
      />
      {!isAdminConfigured && <p className="mb-5 rounded-md bg-warn-soft px-4 py-3 text-warn">Add <code>SUPABASE_SECRET_KEY</code> to the server environment to create accounts and reset passwords.</p>}
      <Card flush>
        <Table caption="Users" head={["Name", "Role", "Access", "Added", ""]}>
          {users.map((u) => (
            <tr key={u.id}>
              <td className="min-w-48"><span className="font-bold">{u.full_name || "No name"}{u.id === me.id && " (you)"}</span><span className="block text-sm text-ink-soft">{u.email}</span></td>
              <td className="capitalize">{u.role}</td>
              <td>{u.is_active ? <Badge tone="good">Active</Badge> : <Badge>No access</Badge>}</td>
              <td className="whitespace-nowrap">{formatDateTime(u.created_at)}</td>
              <td className="text-right">
                <Modal title={`Edit ${u.full_name || u.email}`} trigger="Edit" triggerClass={textLink} triggerLabel={`Edit ${u.full_name || u.email}`}>
                  <ActionForm action={updateUserAccess} submitLabel="Save access">
                    <input type="hidden" name="id" value={u.id} />
                    <Input name="full_name" label="Full name" defaultValue={u.full_name} maxLength={120} />
                    <RoleSelect value={u.role} />
                    <Checkbox name="is_active" label="Can sign in to the dashboard" hint="Turning this off blocks access straight away and keeps their sales history." defaultChecked={u.is_active} />
                  </ActionForm>
                  {u.id !== me.id && (
                    <ActionForm action={resetPassword} submitLabel="Set new password" submitVariant="secondary" className="mt-6 border-t border-line pt-5">
                      <input type="hidden" name="id" value={u.id} />
                      <Input name="password" label="New temporary password" type="text" autoComplete="off" />
                    </ActionForm>
                  )}
                </Modal>
              </td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}
