import type { Metadata } from "next";
import Image from "next/image";
import { deleteGroup, saveGroup } from "@/actions/products";
import { CharacterPhotos } from "@/components/dashboard/image-manager";
import { Card, PageHeader } from "@/components/dashboard/ui";
import { buttonClass } from "@/components/ui/button";
import { ActionForm, Input } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { requireOwner } from "@/lib/auth";
import { getGroups } from "@/lib/data/dashboard";
import { catalogImageUrl } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Characters and types" };

export default async function GroupsPage() {
  await requireOwner();
  const { characters, categories } = await getGroups();
  return (
    <>
      <PageHeader title="Characters and types" back={{ href: "/dashboard/products", label: "Products" }} description="How customers browse the website." />
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card title="Characters" flush actions={<GroupForm kind="characters" noun="character" />}>
          <p className="border-b border-line px-5 pb-4 text-sm text-ink-soft">Without photos here, the website shows the newest photographed product for that character.</p>
          <ul>{characters.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-2.5 first:border-0">
              <span className="font-bold">{c.name}</span>
              <span className="flex items-center gap-1">
                {c.images[0] && <Image src={catalogImageUrl(c.images[0].path)} alt="" width={80} height={100} className="h-12.5 w-10 rounded-sm object-cover" />}
                <Modal title={`${c.name} photos`} trigger={c.images.length ? `Photos (${c.images.length})` : "Add photos"} triggerLabel={`Photos of ${c.name}`} triggerClass={buttonClass({ variant: "secondary", size: "sm" })}>
                  <CharacterPhotos
                    id={c.id} name={c.name}
                    images={c.images.map((i) => ({ id: i.id, url: catalogImageUrl(i.path), credit: i.credit_author && `${i.credit_author}, ${i.credit_license}` }))}
                  />
                </Modal>
                <GroupForm kind="characters" noun="character" item={c} />
              </span>
            </li>
          ))}</ul>
        </Card>
        <Card title="Product types" flush actions={<GroupForm kind="categories" noun="type" />}>
          <ul>{categories.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-3 border-t border-line px-5 py-2.5 first:border-0">
              <span className="font-bold">{c.name}</span>
              <GroupForm kind="categories" noun="type" item={c} />
            </li>
          ))}</ul>
        </Card>
      </div>
    </>
  );
}

function GroupForm({ kind, noun, item }: { kind: "characters" | "categories"; noun: string; item?: { id: string; name: string } }) {
  return (
    <Modal title={item ? `Edit ${item.name}` : `Add ${noun}`} trigger={item ? "Edit" : `Add ${noun}`} triggerLabel={item && `Edit ${item.name}`} triggerClass={buttonClass({ variant: item ? "ghost" : "secondary", size: "sm" })}>
      <ActionForm action={saveGroup} submitLabel="Save">
        <input type="hidden" name="kind" value={kind} />
        <input type="hidden" name="id" value={item?.id ?? ""} />
        <Input name="name" label="Name" defaultValue={item?.name} maxLength={80} />
      </ActionForm>
      {item && (
        <ActionForm action={deleteGroup} submitLabel={`Delete ${noun}`} submitVariant="danger" className="mt-6 border-t border-line pt-5">
          <input type="hidden" name="kind" value={kind} />
          <input type="hidden" name="id" value={item.id} />
          <p className="text-sm text-ink-soft">Only possible when no products use it.</p>
        </ActionForm>
      )}
    </Modal>
  );
}
