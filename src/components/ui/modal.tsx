"use client";

import { X } from "lucide-react";
import { createContext, type ReactNode, useId, useRef } from "react";
import { useCloseOnHide } from "./use-close-on-hide";

export const ModalContext = createContext<{ close: () => void } | null>(null);

/** Native <dialog>: focus trapping, Escape and inert background come from the browser. */
export function Modal({ trigger, triggerClass, triggerLabel, title, children }: {
  trigger: ReactNode; triggerClass?: string; triggerLabel?: string; title: string; children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useCloseOnHide(ref);
  const close = () => ref.current?.close();
  return (
    <>
      <button type="button" className={triggerClass} aria-label={triggerLabel} onClick={() => ref.current?.showModal()}>{trigger}</button>
      <dialog
        ref={ref}
        aria-labelledby={id}
        onClick={(event) => event.target === event.currentTarget && close()}
        className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg rounded-xl bg-paper p-0 text-left whitespace-normal shadow-lift backdrop:bg-ink/50"
      >
        <div className="p-6">
          <div className="mb-5 flex items-start justify-between gap-4">
            <h2 id={id} className="text-xl">{title}</h2>
            <button type="button" onClick={close} aria-label="Close" className="-mt-2 -mr-2 grid size-11 shrink-0 place-items-center rounded-full hover:bg-butter">
              <X className="size-5" />
            </button>
          </div>
          <ModalContext value={{ close }}>{children}</ModalContext>
        </div>
      </dialog>
    </>
  );
}
