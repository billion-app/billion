"use client";

import type { MotionValue } from "motion/react";
import { motion } from "motion/react";

const STEAM = [
  "M96 62C76 44 116 34 96 8",
  "M134 66C112 44 158 30 134 0",
  "M172 62C152 44 192 34 172 8",
];

/** A takeaway cup in flat tones, with the day's price on its sleeve. */
export function CoffeeCup({ steam }: { steam?: MotionValue<number> }) {
  return (
    <svg className="cup" viewBox="0 -8 268 372" aria-hidden="true">
      {STEAM.map((path) => (
        <motion.path
          key={path}
          d={path}
          fill="none"
          stroke="#f4ecda"
          strokeWidth="9"
          strokeLinecap="round"
          style={steam ? { pathLength: steam, opacity: steam } : undefined}
        />
      ))}
      <path
        d="M44 112H224L202 348Q200 358 190 358H78Q68 358 66 348Z"
        fill="#f4ecda"
      />
      <path d="M178 112H224L202 348Q200 358 190 358H162Z" fill="#d8ccae" />
      <rect x="28" y="92" width="212" height="30" rx="9" fill="#fff" />
      <path
        d="M44 92L56 70Q59 64 66 64H202Q209 64 212 70L224 92Z"
        fill="#fff"
      />
      <path d="M52 168H219L207 292H64Z" fill="#ffd60a" />
      <path d="M185 168H219L207 292H173Z" fill="#d9b514" />
      <text
        x="130"
        y="249"
        textAnchor="middle"
        fontSize="54"
        fontWeight="800"
        letterSpacing="-2.5"
        fill="#000"
      >
        $2.60
      </text>
    </svg>
  );
}
