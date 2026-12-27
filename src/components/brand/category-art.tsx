import type { ReactNode } from "react";

/**
 * Original line-and-fill drawings of product types. They stand in when a product
 * has no photo yet, so no character artwork is ever implied or reproduced.
 */
const line = { stroke: "#403c3a", strokeWidth: 3, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const O = "#f08f55";
const P = "#f9d8c4";
const Y = "#f7efcb";
const W = "#fffdfc";

const art: Record<string, ReactNode> = {
  plushies: (
    <g {...line}>
      <circle cx="33" cy="30" r="10" fill={P} /><circle cx="67" cy="30" r="10" fill={P} />
      <ellipse cx="50" cy="70" rx="24" ry="19" fill={P} /><circle cx="50" cy="42" r="23" fill={W} />
      <path d="M42 42v1M58 42v1M46 50q4 4 8 0" fill="none" /><ellipse cx="50" cy="73" rx="11" ry="9" fill={W} />
    </g>
  ),
  dolls: (
    <g {...line}>
      <path d="M34 88 42 55h16l8 33z" fill={O} /><circle cx="50" cy="36" r="19" fill={W} />
      <path d="M31 36q2-20 19-20t19 20q-10-2-14-9-8 9-24 9z" fill={Y} /><path d="M44 41v1M56 41v1M47 48q3 2 6 0" fill="none" />
    </g>
  ),
  keychains: (
    <g {...line}>
      <circle cx="50" cy="22" r="11" fill="none" /><path d="M50 33v11" fill="none" />
      <rect x="29" y="44" width="42" height="42" rx="15" fill={O} /><path d="M50 76 40 66q-3-9 6-8l4 3 4-3q9-1 6 8z" fill={W} />
    </g>
  ),
  charms: (
    <g {...line}>
      <path d="M50 12q-18 14 0 26 18-12 0-26z" fill="none" /><path d="M50 38v10" fill="none" />
      <path d="m50 48 6 13 14 2-10 10 2 14-12-7-12 7 2-14-10-10 14-2z" fill={Y} />
    </g>
  ),
  "mini-figures": (
    <g {...line}>
      <ellipse cx="50" cy="82" rx="28" ry="8" fill={O} /><path d="M38 80V60q0-10 12-10t12 10v20z" fill={P} />
      <circle cx="50" cy="36" r="18" fill={W} /><path d="M50 18v-6M43 37v1M57 37v1M47 44q3 2 6 0" fill="none" />
    </g>
  ),
  gachapon: (
    <g {...line}>
      <g transform="rotate(-18 50 50)">
        <path d="M20 54V46a30 30 0 0 1 60 0v8z" fill={W} />
        <path d="m50 25 4.500 9 10 1.500-7.200 7 1.700 10-9-4.700-9 4.700 1.700-10-7.200-7 10-1.500z" fill={Y} />
        <path d="M20 54v3a30 30 0 0 0 60 0v-3z" fill={O} /><path d="M15 54h70" fill="none" strokeWidth="6" />
      </g>
    </g>
  ),
  stationery: (
    <g {...line}>
      <rect x="22" y="22" width="42" height="56" rx="7" fill={W} /><path d="M22 34h42M32 48h20M32 58h14" fill="none" />
      <path d="m62 76 5-34 11 2-6 33-6 7z" fill={O} />
    </g>
  ),
  bags: (
    <g {...line}>
      <path d="M37 42V31a13 13 0 0 1 26 0v11" fill="none" /><path d="M24 40h52l5 44H19z" fill={Y} />
      <circle cx="50" cy="62" r="9" fill={O} />
    </g>
  ),
  pouches: (
    <g {...line}>
      <path d="M32 36q-18 46 0 50h36q18-4 0-50z" fill={P} /><path d="M29 36h42M36 36l-6-15h40l-6 15" fill={W} />
      <path d="M71 36q12 4 9 16" fill="none" /><path d="M50 72 42 64q-2-7 5-6l3 2.500 3-2.500q7-1 5 6z" fill={W} />
    </g>
  ),
  accessories: (
    <g {...line}>
      <path d="M50 52Q22 26 20 48t30 4zM50 52q28-26 30-4t-30 4z" fill={O} /><path d="m45 58-10 24M55 58l10 24" fill="none" />
      <circle cx="50" cy="52" r="8" fill={Y} />
    </g>
  ),
};

export function CategoryArt({ slug, className }: { slug: string; className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      {art[slug] ?? art.gachapon}
    </svg>
  );
}
