"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export type GachaPrize = { name: string; href: string; note: string };

const CAPSULES = [
  [104, 158, "#f08f55"], [146, 166, "#f7efcb"], [190, 162, "#f9d8c4"], [232, 156, "#f08f55"],
  [122, 122, "#f9d8c4"], [168, 128, "#f08f55"], [212, 120, "#f7efcb"], [146, 88, "#f7efcb"], [192, 86, "#f9d8c4"],
] as const;

function Capsule({ x, y, color, r = 21 }: { x: number; y: number; color: string; r?: number }) {
  return (
    <g stroke="#403c3a" strokeWidth="3">
      <circle cx={x} cy={y} r={r} fill="#fffdfc" />
      <path d={`M${x - r} ${y}a${r} ${r} 0 0 1 ${r * 2} 0z`} fill={color} />
      <path d={`M${x - r * 0.55} ${y - r * 0.4}q${r * 0.2}-${r * 0.3} ${r * 0.5}-${r * 0.35}`} fill="none" stroke="#fffdfc" strokeLinecap="round" />
    </g>
  );
}

/** Turn the knob, get a random item from the actual catalog. */
export function GachaMachine({ prizes }: { prizes: GachaPrize[] }) {
  const [turns, setTurns] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [prize, setPrize] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  function turn() {
    if (spinning) return;
    setSpinning(true);
    setTurns((t) => t + 1);
    timer.current = setTimeout(() => {
      setPrize((previous) => {
        // Never the same capsule twice in a row.
        const options = prizes.map((_, i) => i).filter((i) => i !== previous || prizes.length === 1);
        return options[Math.floor(Math.random() * options.length)];
      });
      setSpinning(false);
    }, 850);
  }

  const won = prize === null ? null : prizes[prize];
  const color = CAPSULES[turns % CAPSULES.length][2];

  return (
    <div className="mx-auto flex w-full max-w-90 flex-col items-center">
      <svg viewBox="0 0 336 372" className="gacha w-full max-w-84 overflow-visible" data-spinning={spinning} aria-hidden>
        <ellipse cx="168" cy="358" rx="132" ry="10" fill="#403c3a" opacity="0.1" />
        <g stroke="#403c3a" strokeWidth="4" strokeLinejoin="round">
          <circle cx="168" cy="116" r="104" fill="#fffdfc" />
          {CAPSULES.map(([x, y, c], i) => (
            <g key={i} className="gacha-capsule" style={{ "--i": i } as React.CSSProperties}>
              <Capsule x={x} y={y} color={c} />
            </g>
          ))}
          <path d="M88 78q14-36 48-48" fill="none" stroke="#fffdfc" strokeWidth="9" strokeLinecap="round" />
          <path d="M132 18q0-14 36-14t36 14z" fill="#f08f55" />
          <path d="M62 190h212l14 156q1 8-8 8H56q-9 0-8-8z" fill="#f08f55" />
          <path d="M52 182h232q8 0 8 8v12q0 8-8 8H52q-8 0-8-8v-12q0-8 8-8z" fill="#f7efcb" />
          <rect x="186" y="236" width="78" height="86" rx="16" fill="#fffdfc" />
          <path d="M186 296h78v10q0 16-16 16h-46q-16 0-16-16z" fill="#f9d8c4" />
          <circle cx="116" cy="272" r="40" fill="#f7efcb" />
          <g className="gacha-knob" style={{ rotate: `${turns * 180}deg` }}>
            <circle cx="116" cy="272" r="27" fill="#fffdfc" />
            <rect x="92" y="264" width="48" height="16" rx="8" fill="#403c3a" />
          </g>
        </g>
        {won && !spinning && (
          <g key={turns} className="gacha-drop">
            <Capsule x={225} y={286} color={color} r={24} />
          </g>
        )}
      </svg>
      <button
        type="button"
        onClick={turn}
        disabled={spinning}
        className="-mt-3 min-h-11 rounded-full border-3 border-ink bg-butter px-6 font-bold transition active:translate-y-0.5 enabled:hover:bg-peach"
      >
        {won ? "Turn again" : "Turn the knob"}
      </button>
      <div aria-live="polite" className="mt-3 min-h-14 text-center">
        {won && !spinning ? (
          <Link key={turns} href={won.href} className="enter-pop inline-block rounded-lg bg-paper px-5 py-2.5 shadow-soft">
            <span className="block text-sm text-ink-soft">{won.note}</span>
            <span className="font-bold text-orange-ink underline decoration-2 underline-offset-4">{won.name}</span>
          </Link>
        ) : (
          <p className="pt-2 text-sm text-ink-soft">{spinning ? "Rattle, rattle…" : "A capsule picks something for you."}</p>
        )}
      </div>
    </div>
  );
}
