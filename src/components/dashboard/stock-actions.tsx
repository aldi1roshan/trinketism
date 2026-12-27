import { adjustStock, receiveStock, setThreshold } from "@/actions/products";
import { buttonClass } from "@/components/ui/button";
import { ActionForm, Input, RupiahInput, Select } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";

export function StockActions({ product }: { product: { id: string; name: string; onHand: number; threshold: number } }) {
  const id = <input type="hidden" name="product_id" value={product.id} />;
  return (
    <div className="flex gap-1.5">
      <Modal title={`Receive ${product.name}`} trigger="Receive" triggerLabel={`Receive stock for ${product.name}`} triggerClass={buttonClass({ size: "sm" })}>
        <ActionForm action={receiveStock} submitLabel="Receive stock" idempotent>
          {id}
          <Input name="quantity" label="Quantity received" type="number" min={1} inputMode="numeric" />
          <RupiahInput name="unit_cost" label="Cost per unit (Rp)" hint="Include shipping and customs per unit. This updates the average cost." />
          <Input name="note" label="Note" optional maxLength={300} placeholder="Supplier or invoice number" />
        </ActionForm>
      </Modal>
      <Modal title={`Adjust ${product.name}`} trigger="Adjust" triggerLabel={`Adjust stock for ${product.name}`} triggerClass={buttonClass({ variant: "secondary", size: "sm" })}>
        <p className="mb-4 text-ink-soft">{product.onHand} on hand. Use this for counting corrections and damage, not for new purchases.</p>
        <ActionForm action={adjustStock} submitLabel="Save adjustment" idempotent>
          {id}
          <div className="grid gap-4 sm:grid-cols-2">
            <Select name="direction" label="Change"><option value="remove">Remove units</option><option value="add">Add units</option></Select>
            <Input name="quantity" label="Quantity" type="number" min={1} inputMode="numeric" />
          </div>
          <Select name="reason" label="Reason"><option>Stock count correction</option><option>Damaged</option><option>Lost</option><option>Sample or gift</option><option>Returned to supplier</option><option>Other</option></Select>
          <Input name="note" label="Note" optional maxLength={200} />
        </ActionForm>
        <ActionForm action={setThreshold} submitLabel="Save alert level" submitVariant="secondary" className="mt-6 border-t border-line pt-5">
          {id}
          <Input name="threshold" label="Low stock alert at" type="number" min={0} inputMode="numeric" defaultValue={product.threshold} />
        </ActionForm>
      </Modal>
    </div>
  );
}
