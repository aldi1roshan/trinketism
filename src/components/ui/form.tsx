"use client";

import { AlertCircle, CheckCircle2, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { type ComponentProps, createContext, type ReactNode, use, useId, useRef, useState, useTransition } from "react";
import type { ActionResult } from "@/lib/action-result";
import { cx } from "@/lib/format";
import { buttonClass } from "./button";
import { ModalContext } from "./modal";

const ErrorsContext = createContext<Record<string, string>>({});

type Props = {
  action: (state: ActionResult | null, form: FormData) => Promise<ActionResult>;
  children: ReactNode;
  submitLabel: string;
  submitVariant?: "primary" | "danger" | "secondary";
  className?: string;
  /** Sends a stable key so that a retry after a dropped connection is not applied twice. */
  idempotent?: boolean;
  resetOnSuccess?: boolean;
  redirectTo?: string;
};

/** Submits to a server action and handles pending, error and success states. Keeps input on failure. */
export function ActionForm({ action, children, submitLabel, submitVariant = "primary", className, idempotent, resetOnSuccess, redirectTo }: Props) {
  const [state, setState] = useState<ActionResult | null>(null);
  const [pending, start] = useTransition();
  const key = useRef<string | null>(null);
  const modal = use(ModalContext);
  const router = useRouter();

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    if (idempotent) {
      key.current ??= crypto.randomUUID();
      data.set("idempotency_key", key.current);
    }
    start(async () => {
      let result: ActionResult;
      try {
        result = await action(null, data);
      } catch (error) {
        // redirect() and friends travel as errors and must keep going.
        if (error && typeof error === "object" && "digest" in error && String(error.digest).startsWith("NEXT_")) {
          form.reset(); // the page stays mounted in the background; do not keep the old entry
          throw error;
        }
        result = { ok: false, message: "Couldn't reach the server. Check your connection and try again." };
      }
      setState(result);
      if (result?.ok) {
        key.current = null;
        if (resetOnSuccess || modal) form.reset();
        if (redirectTo) router.push(redirectTo);
        modal?.close();
      }
    });
  }

  return (
    <form onSubmit={submit} className={cx("space-y-5", className)} noValidate>
      <ErrorsContext value={state && !state.ok ? (state.fieldErrors ?? {}) : {}}>{children}</ErrorsContext>
      <FormMessage state={state} />
      <button type="submit" disabled={pending} className={buttonClass({ variant: submitVariant })}>
        {pending && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
        {submitLabel}
      </button>
    </form>
  );
}

export function FormMessage({ state }: { state: ActionResult | null }) {
  if (!state?.message) return null;
  const Icon = state.ok ? CheckCircle2 : AlertCircle;
  return (
    <p role={state.ok ? "status" : "alert"} className={cx("flex items-start gap-2 rounded-md px-4 py-3 font-semibold", state.ok ? "bg-good-soft text-good" : "bg-bad-soft text-bad")}>
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden /> {state.message}
    </p>
  );
}

const control =
  "w-full rounded-md border-2 border-line-strong bg-paper px-3.5 min-h-11 text-base aria-invalid:border-bad disabled:opacity-60";

function useField(name: string) {
  const id = useId();
  const error = use(ErrorsContext)[name];
  return { id, error, aria: { "aria-invalid": error ? true : undefined, "aria-describedby": `${id}-note` } as const };
}
function Wrap({ id, label, hint, error, optional, children, className }: { id: string; label: string; hint?: ReactNode; error?: string; optional?: boolean; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block font-bold">
        {label} {optional && <span className="font-normal text-ink-soft">(optional)</span>}
      </label>
      {children}
      <p id={`${id}-note`} className={cx("mt-1.5 text-sm empty:hidden", error ? "font-semibold text-bad" : "text-ink-soft")}>{error ?? hint}</p>
    </div>
  );
}
type FieldExtras = { name: string; label: string; hint?: ReactNode; optional?: boolean; wrapClass?: string };

export function Input({ name, label, hint, optional, wrapClass, className, ...props }: FieldExtras & ComponentProps<"input">) {
  const { id, error, aria } = useField(name);
  return (
    <Wrap {...{ id, label, hint, error, optional }} className={wrapClass}>
      <input id={id} name={name} className={cx(control, className)} {...aria} {...props} />
    </Wrap>
  );
}
export function RupiahInput(props: FieldExtras & ComponentProps<"input">) {
  return <Input inputMode="numeric" autoComplete="off" placeholder="e.g. 120.000" {...props} />;
}
export function Textarea({ name, label, hint, optional, wrapClass, ...props }: FieldExtras & ComponentProps<"textarea">) {
  const { id, error, aria } = useField(name);
  return (
    <Wrap {...{ id, label, hint, error, optional }} className={wrapClass}>
      <textarea id={id} name={name} rows={4} className={cx(control, "py-2.5")} {...aria} {...props} />
    </Wrap>
  );
}
export function Select({ name, label, hint, optional, wrapClass, children, ...props }: FieldExtras & ComponentProps<"select">) {
  const { id, error, aria } = useField(name);
  return (
    <Wrap {...{ id, label, hint, error, optional }} className={wrapClass}>
      <select id={id} name={name} className={control} {...aria} {...props}>{children}</select>
    </Wrap>
  );
}
export function Checkbox({ name, label, hint, ...props }: FieldExtras & ComponentProps<"input">) {
  const id = useId();
  return (
    <div className="flex items-start gap-3">
      <input id={id} name={name} type="checkbox" className="mt-0.5 size-5 shrink-0 accent-orange-ink" {...props} />
      <label htmlFor={id} className="font-bold">
        {label}
        {hint && <span className="block text-sm font-normal text-ink-soft">{hint}</span>}
      </label>
    </div>
  );
}
