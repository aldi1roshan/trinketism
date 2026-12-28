import { Camera } from "lucide-react";
import { cx } from "@/lib/format";

/** Says plainly that a photo is missing. Never a drawing that could pass for the product. */
export function PhotoPlaceholder({ large, className }: { large?: boolean; className?: string }) {
  return (
    <div className={cx("confetti grid size-full place-items-center bg-butter", className)}>
      <p className={cx("flex flex-col items-center gap-2 text-center font-bold text-ink-soft", large ? "text-base" : "px-3 text-xs sm:text-sm")}>
        <span className={cx("grid place-items-center rounded-full bg-paper", large ? "size-16" : "size-11")}>
          <Camera className={large ? "size-7" : "size-5"} aria-hidden />
        </span>
        Photo coming soon
      </p>
    </div>
  );
}
