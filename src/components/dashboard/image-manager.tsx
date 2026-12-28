"use client";

import { ArrowLeft, FolderInput, ImagePlus, LoaderCircle, RefreshCw, Star, Trash2 } from "lucide-react";
import Image from "next/image";
import { useRef, useState, useTransition } from "react";
import type { ActionResult } from "@/lib/action-result";
import { uploadImage } from "@/lib/upload";
import { buttonClass } from "@/components/ui/button";
import { ActionForm, Select } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import {
  addCharacterImage, addProductImage, copyImageToCharacter, makeCoverImage, moveImageEarlier, moveProductImage,
  removeCharacterImage, removeProductImage, replaceCharacterImage, replaceProductImage,
} from "@/actions/products";
import { setQrisImage } from "@/actions/admin";

function useWork() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const run = (work: () => Promise<ActionResult | void>) =>
    start(async () => {
      setError(undefined);
      try {
        const result = await work();
        if (result && !result.ok) setError(result.message);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong.");
      }
    });
  return { pending, error, run };
}

const iconButton = "grid size-9 place-items-center rounded-full hover:bg-butter disabled:opacity-50";

function UploadButton({ label, pending, multiple, icon, onFiles }: { label: string; pending: boolean; multiple?: boolean; icon?: boolean; onFiles: (files: File[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      {icon ? (
        <button type="button" disabled={pending} onClick={() => input.current?.click()} aria-label={label} title="Replace" className={iconButton}><RefreshCw className="size-4" /></button>
      ) : (
        <button type="button" disabled={pending} onClick={() => input.current?.click()} className={buttonClass({ variant: "secondary", size: "sm" })}>
          {pending ? <LoaderCircle className="size-4 animate-spin" /> : <ImagePlus className="size-4" />} {pending ? "Working…" : label}
        </button>
      )}
      <input
        ref={input} type="file" accept="image/*" multiple={multiple} hidden aria-label={label}
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = "";
          if (files.length) onFiles(files);
        }}
      />
    </>
  );
}
const Problem = ({ text }: { text?: string }) => (text ? <p role="alert" className="mt-3 font-semibold text-bad">{text}</p> : null);

export function ProductImages({ productId, images, characterName, otherProducts }: {
  productId: string;
  images: { id: string; url: string }[];
  characterName?: string;
  otherProducts: { id: string; name: string; sku: string }[];
}) {
  const { pending, error, run } = useWork();
  return (
    <div>
      {images.length > 0 && (
        <ul className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-2">
          {images.map((image, i) => (
            <li key={image.id} className="relative">
              <Image src={image.url} alt={`Photo ${i + 1}`} width={300} height={300} className="aspect-square w-full rounded-md bg-butter object-cover" />
              {i === 0 && <span className="absolute top-1.5 left-1.5 rounded-full bg-ink px-2 py-0.5 text-xs font-bold text-cream">Cover</span>}
              <div className="mt-1 flex justify-between">
                {i > 1 && <MoveEarlier kind="product" id={image.id} n={i + 1} pending={pending} run={run} />}
                {i > 0 && (
                  <button type="button" disabled={pending} onClick={() => run(() => makeCoverImage(productId, image.id))} aria-label={`Make photo ${i + 1} the cover`} title="Make cover" className={iconButton}><Star className="size-4" /></button>
                )}
                <UploadButton
                  icon label={`Replace photo ${i + 1}`} pending={pending}
                  onFiles={([file]) => run(async () => replaceProductImage(image.id, await uploadImage(file, "catalog", `products/${productId}`)))}
                />
                <Modal title="Use this photo elsewhere" trigger={<FolderInput className="size-4" />} triggerLabel={`Use photo ${i + 1} elsewhere`} triggerClass={iconButton}>
                  {characterName && (
                    <div className="mb-6 border-b border-line pb-6">
                      <p className="mb-3">Show a copy of this photo on the {characterName} card on the website.</p>
                      <CopyToCharacter imageId={image.id} characterName={characterName} />
                    </div>
                  )}
                  {otherProducts.length > 0 ? (
                    <ActionForm action={moveProductImage} submitLabel="Move photo">
                      <input type="hidden" name="image_id" value={image.id} />
                      <Select name="product_id" label="Move it to another product" defaultValue="" hint="It will no longer show on this product.">
                        <option value="" disabled>Choose a product</option>
                        {otherProducts.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}
                      </Select>
                    </ActionForm>
                  ) : <p className="text-ink-soft">Add another product to move photos between them.</p>}
                </Modal>
                <button type="button" disabled={pending} onClick={() => run(() => removeProductImage(image.id))} aria-label={`Delete photo ${i + 1}`} title="Delete" className="grid size-9 place-items-center rounded-full text-bad hover:bg-bad-soft"><Trash2 className="size-4" /></button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <UploadButton
        label="Add photos" multiple pending={pending}
        onFiles={(files) => run(async () => {
          for (const file of files) {
            const result = await addProductImage(productId, await uploadImage(file, "catalog", `products/${productId}`));
            if (!result.ok) return result;
          }
        })}
      />
      <p className="mt-2 text-sm text-ink-soft">Square photos look best. The first one is the cover.</p>
      <Problem text={error} />
    </div>
  );
}

function CopyToCharacter({ imageId, characterName }: { imageId: string; characterName: string }) {
  const { pending, error, run } = useWork();
  const [done, setDone] = useState(false);
  return (
    <>
      <button
        type="button" disabled={pending} className={buttonClass({ variant: "secondary" })}
        onClick={() => run(async () => {
          setDone(false);
          const result = await copyImageToCharacter(imageId);
          setDone(result.ok);
          return result;
        })}
      >
        {pending && <LoaderCircle className="size-4 animate-spin" />} Use as {characterName} photo
      </button>
      {done && <p role="status" className="mt-3 font-semibold text-good">Done. The {characterName} card now shows this photo.</p>}
      <Problem text={error} />
    </>
  );
}

type CharacterPhoto = { id: string; url: string; credit: string | null };

export function CharacterPhotos({ id, name, images }: { id: string; name: string; images: CharacterPhoto[] }) {
  const { pending, error, run } = useWork();
  const upload = (file: File) => uploadImage(file, "catalog", `characters/${id}`, 1200);
  return (
    <div>
      {images.length > 0 && (
        <ul className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {images.map((image, i) => (
            <li key={image.id} className="relative">
              <Image src={image.url} alt={`${name} photo ${i + 1}`} width={240} height={300} className="aspect-4/5 w-full rounded-md bg-butter object-cover" />
              {i === 0 && <span className="absolute top-1.5 left-1.5 rounded-full bg-ink px-2 py-0.5 text-xs font-bold text-cream">Card</span>}
              <div className="mt-1 flex justify-between">
                {i > 0 && <MoveEarlier kind="character" id={image.id} n={i + 1} pending={pending} run={run} />}
                <UploadButton icon label={`Replace ${name} photo ${i + 1}`} pending={pending} onFiles={([file]) => run(async () => replaceCharacterImage(image.id, await upload(file)))} />
                <button type="button" disabled={pending} onClick={() => run(() => removeCharacterImage(image.id))} aria-label={`Delete ${name} photo ${i + 1}`} title="Delete" className="grid size-9 place-items-center rounded-full text-bad hover:bg-bad-soft"><Trash2 className="size-4" /></button>
              </div>
              {image.credit && <p className="text-xs text-ink-soft">Example photo by {image.credit}</p>}
            </li>
          ))}
        </ul>
      )}
      <UploadButton
        label={`Add ${name} photos`} multiple pending={pending}
        onFiles={(files) => run(async () => {
          for (const file of files) {
            const result = await addCharacterImage(id, await upload(file));
            if (!result.ok) return result;
          }
        })}
      />
      <p className="mt-2 text-sm text-ink-soft">The first photo is the card on the website. Upright photos (4:5) fit best.</p>
      <Problem text={error} />
    </div>
  );
}

function MoveEarlier({ kind, id, n, pending, run }: { kind: "product" | "character"; id: string; n: number; pending: boolean; run: (work: () => Promise<ActionResult>) => void }) {
  return (
    <button type="button" disabled={pending} onClick={() => run(() => moveImageEarlier(kind, id))} aria-label={`Move photo ${n} earlier`} title="Move earlier" className={iconButton}><ArrowLeft className="size-4" /></button>
  );
}

export function QrisImage({ url }: { url: string | null }) {
  const { pending, error, run } = useWork();
  return (
    <div>
      {/* Signed URL for a private file: skip the public image optimizer. */}
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="Current QRIS code" className="mb-4 max-h-72 rounded-md border border-line" />
      ) : <p className="mb-4 text-ink-soft">No QRIS image yet. Upload the static code from GoPay Business so cashiers can show it to customers.</p>}
      <div className="flex gap-2">
        <UploadButton label={url ? "Replace image" : "Upload QRIS image"} pending={pending} onFiles={([file]) => run(async () => setQrisImage(await uploadImage(file, "business", "qris", 1400)))} />
        {url && <button type="button" disabled={pending} onClick={() => run(() => setQrisImage(null))} className={buttonClass({ variant: "ghost", size: "sm" }, "text-bad")}>Remove</button>}
      </div>
      <Problem text={error} />
    </div>
  );
}
