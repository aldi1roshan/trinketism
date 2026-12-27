import { cx } from "@/lib/format";

/**
 * Text wordmark. The official logo file was not in the repository, so to swap it
 * in, add it to /public and replace the contents of this one component.
 */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-2 font-display text-xl leading-none tracking-tight", className)}>
      <svg viewBox="0 0 32 32" className="size-[1.4em] shrink-0" aria-hidden>
        <circle cx="16" cy="16" r="14.5" className="fill-paper" />
        <path d="M1.5 16a14.5 14.5 0 0 1 29 0z" className="fill-orange" />
        <circle cx="16" cy="16" r="14.5" fill="none" className="stroke-ink" strokeWidth="2" />
        <path d="M1.5 16h29" className="stroke-ink" strokeWidth="2" />
      </svg>
      trinketism
    </span>
  );
}
