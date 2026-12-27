import { cx } from "@/lib/format";

const variants = {
  primary: "bg-orange text-ink hover:bg-orange-strong shadow-[inset_0_-3px_0_rgb(64_60_58/0.14)]",
  secondary: "border-2 border-line-strong bg-paper text-ink hover:border-ink",
  ghost: "text-ink hover:bg-butter",
  danger: "bg-bad text-white hover:brightness-90",
} as const;
const sizes = {
  sm: "min-h-9 px-3.5 text-sm",
  md: "min-h-11 px-5",
  lg: "min-h-13 px-7 text-lg",
} as const;

export function buttonClass(
  { variant = "primary", size = "md" }: { variant?: keyof typeof variants; size?: keyof typeof sizes } = {},
  className?: string,
) {
  return cx(
    "inline-flex items-center justify-center gap-2 rounded-full text-center font-bold transition duration-200 ease-out active:scale-[0.96] disabled:pointer-events-none disabled:opacity-50",
    variants[variant],
    sizes[size],
    className,
  );
}
