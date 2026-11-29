"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { motion, useTransform } from "motion/react";
import posthog from "posthog-js";

import type { Accent } from "./accents";
import { ACCENTS } from "./accents";
import { Phone, useSceneProgress } from "./parts";

/** The app's colour swatch: two dots, a tick, and a pen loop when chosen. */
function Swatch({ accent, chosen }: { accent: Accent; chosen: boolean }) {
  return (
    <svg viewBox="0 0 84 68" aria-hidden="true">
      <circle cx="34" cy="34" r="23" fill={accent.main} />
      <circle cx="58" cy="40" r="14" fill={accent.partner} />
      <path
        d="M24 35l7.5 7.5L46 27"
        fill="none"
        stroke={accent.shade}
        strokeWidth="5.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {chosen ? (
        <path
          className="swatch-loop"
          d="M24 5C52-3 70 17 66 38S40 70 19 61S-2 24 15 12C21 7 29 5 38 6"
          fill="none"
          stroke={accent.main}
          strokeWidth="2.8"
          strokeLinecap="round"
          pathLength={1}
        />
      ) : null}
    </svg>
  );
}

interface Pick {
  accent: Accent;
  /** The colour being painted over. */
  from: Accent;
  /** Where the new colour spreads from, as a share of the section. */
  at: string;
}

/**
 * "Make it yours": choosing a colour floods the screen from the swatch and
 * shows the app as it really looks in it. The block arrives as a rounded card
 * that opens to full width.
 */
export function Themes({
  accent,
  onPick,
}: {
  accent: Accent;
  onPick: (next: Accent) => void;
}) {
  const ref = useRef<HTMLElement>(null);
  const arrival = useSceneProgress(ref, ["start end", "start start"]);
  const shape = useTransform(arrival, (part) => {
    const left = 1 - Math.min(1, part / 0.92);
    return `inset(0 ${left * 13}vw 0 ${left * 13}vw round ${left * 64}px ${left * 64}px 0px 0px)`;
  });
  const [pick, setPick] = useState<Pick>({
    accent,
    from: accent,
    at: "50% 50%",
  });

  const choose = (next: Accent, button: HTMLElement) => {
    if (next.id === accent.id) return;
    const section = ref.current?.getBoundingClientRect();
    const box = button.getBoundingClientRect();
    const at = section
      ? `${box.left + box.width / 2 - section.left}px ${box.top + box.height / 2 - section.top}px`
      : "50% 50%";
    setPick({ accent: next, from: accent, at });
    onPick(next);
    posthog.capture("home_color_tried", { color: next.id });
  };

  return (
    <motion.section
      className="themes"
      id="colors"
      ref={ref}
      data-ground="theme"
      aria-labelledby="colors-title"
      style={
        {
          clipPath: shape,
          "--from": pick.from.main,
          "--at": pick.at,
        } as unknown as React.CSSProperties
      }
    >
      {/* The key restarts the spread each time a colour is picked. */}
      <div className="bloom" key={pick.accent.id} aria-hidden="true" />
      <div className="themes-words">
        <h2 id="colors-title">Make it yours.</h2>
        <p>Billion comes in six colors. Tap one.</p>
      </div>
      <div className="themes-phone">
        <Phone>
          {ACCENTS.map((choice) => (
            <Image
              key={choice.id}
              src={choice.shot}
              alt={
                choice.id === accent.id
                  ? `Billion’s home screen in ${choice.name}`
                  : ""
              }
              aria-hidden={choice.id !== accent.id}
              className={choice.id === accent.id ? "shot shot-on" : "shot"}
              sizes="(max-width: 899px) 74vw, 400px"
            />
          ))}
        </Phone>
      </div>
      <div className="swatches" role="group" aria-label="Pick a color">
        {ACCENTS.map((choice) => (
          <button
            key={choice.id}
            type="button"
            aria-pressed={choice.id === accent.id}
            onClick={(event) => choose(choice, event.currentTarget)}
          >
            <span className="swatch-plate">
              <Swatch accent={choice} chosen={choice.id === accent.id} />
              <span style={{ color: choice.main }}>{choice.name}</span>
            </span>
          </button>
        ))}
      </div>
    </motion.section>
  );
}
