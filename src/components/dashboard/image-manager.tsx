"use client";

import { ImagePlus, LoaderCircle, Star, Trash2 } from "lucide-react";
import Image from "next/image";
import { useRef, useState, useTransition } from "react";
import type { ActionResult } from "@/lib/action-result";
import { uploadImage } from "@/lib/upload";
import { buttonClass } from "@/components/ui/button";
import { addProductImage, makeCoverImage, removeProductImage, setCharacterImage } from "@/actions/products";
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

function UploadButton({ label, pending, multiple, onFiles }: { label: string; pending: boolean; multiple?: boolean; onFiles: (files: File[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" disabled={pending} onClick={() => input.current?.click()} className={buttonClass({ variant: "secondary", size: "sm" })}>
        {pending ? <LoaderCircle className="size-4 animate-spin" /> : <ImagePlus className="size-4" />} {pending ? "Working…" : label}
      </button>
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

export function ProductImages({ productId, images }: { productId: string; images: { id: string; url: string }[] }) {
  const { pending, error, run } = useWork();
  return (
    <div>
      {images.length > 0 && (
        <ul className="mb-4 grid grid-cols-3 gap-3">
          {images.map((image, i) => (
            <li key={image.id} className="relative">
              <Image src={image.url} alt={`Photo ${i + 1}`} width={200} height={200} className="aspect-square w-full rounded-md bg-butter object-cover" />
              {i === 0 && <span className="absolute top-1.5 left-1.5 rounded-full bg-ink px-2 py-0.5 text-xs font-bold text-cream">Cover</span>}
              <div className="mt-1 flex justify-between">
                {i > 0 ? (
                  <button type="button" disabled={pending} onClick={() => run(() => makeCoverImage(productId, image.id))} aria-label={`Make photo ${i + 1} the cover`} title="Make cover" className="grid size-9 place-items-center rounded-full hover:bg-butter"><Star className="size-4" /></button>
                ) : <span />}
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

export function CharacterImage({ id, name, url }: { id: string; name: string; url: string | null }) {
  const { pending, error, run } = useWork();
  return (
    <div>
      <div className="flex items-center gap-2">
        {url && <Image src={url} alt="" width={40} height={40} className="size-10 rounded-full object-cover" />}
        <UploadButton label={url ? "Change" : `Add image`} pending={pending} onFiles={([file]) => run(async () => setCharacterImage(id, await uploadImage(file, "catalog", `characters/${id}`, 600)))} />
        {url && <button type="button" disabled={pending} onClick={() => run(() => setCharacterImage(id, null))} aria-label={`Remove image for ${name}`} className="grid size-9 place-items-center rounded-full text-bad hover:bg-bad-soft"><Trash2 className="size-4" /></button>}
      </div>
      <Problem text={error} />
    </div>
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
