import Image from "next/image";
import logo from "@/assets/trinketism-logo.png";
import { cx } from "@/lib/format";

/** The official round logo. `size` is its width in CSS pixels; pass a class for responsive sizes. */
export function Logo({ size, className, eager = false }: { size: number; className?: string; eager?: boolean }) {
  return (
    <Image src={logo} alt="Trinketism" width={size} height={size} quality={90} loading={eager ? "eager" : "lazy"} className={cx("shrink-0 rounded-full", className)} />
  );
}
