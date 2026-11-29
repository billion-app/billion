"use client";

import type { MotionValue } from "motion/react";
import { useRef } from "react";
import { motion, useTransform } from "motion/react";

import { useSceneProgress } from "../parts";
import { Beat } from "./beat";
import { land, span, typed } from "./motion";

const SEARCHES = [
  { text: "outdoor seating", from: 0.08, to: 0.22 },
  { text: "sign rules", from: 0.38, to: 0.48 },
];

/**
 * Example topics. `found` is when a search turns one up; the rest only burst
 * out once the reader is told nobody thought to ask. Colour, size and tilt are
 * set by hand so that no two neighbours match.
 */
const TOPICS: {
  name: string;
  tilt: number;
  size?: "big" | "huge";
  tone?: "accent" | "tangerine" | "rose" | "leaf";
  found?: number;
}[] = [
  { name: "Grease disposal", tone: "accent", tilt: -5, size: "big" },
  { name: "Remodel permits", tone: "rose", tilt: 3 },
  { name: "Outdoor seating", tilt: -2, found: 0.23 },
  { name: "Packaging", tone: "leaf", tilt: 6, size: "big" },
  { name: "Fire checks", tone: "tangerine", tilt: 4 },
  { name: "Minimum wage", tone: "accent", tilt: -3, size: "huge" },
  { name: "Sign rules", tilt: 3, found: 0.49 },
  { name: "Parking", tone: "rose", tilt: -6, size: "big" },
  { name: "Trash pickup", tone: "leaf", tilt: -3 },
  { name: "Health rules", tone: "tangerine", tilt: 5, size: "big" },
  { name: "License fees", tone: "accent", tilt: -4, size: "big" },
  { name: "Sidewalk use", tone: "rose", tilt: 3 },
];

/** When the searching stops and everything nobody asked about appears. */
const TURN = 0.6;

function Topic({
  p,
  index,
  name,
  tilt,
  size,
  tone,
  found,
}: (typeof TOPICS)[number] & { p: MotionValue<number>; index: number }) {
  // Out of reading order, so the missed ones seem to burst out everywhere.
  const missed = 0.64 + ((index * 5) % TOPICS.length) * 0.018;
  const at = found ?? missed;
  // What was searched for steps back, leaving the stage to what was not.
  const opacity = useTransform(
    () =>
      span(p.get(), at, at + 0.01) -
      (found ? span(p.get(), TURN, TURN + 0.06) : 0),
  );
  const transform = useTransform(() => {
    const on = land(p.get(), at, at + 0.07);
    const spin = (1 - on) * tilt * 4;
    return `scale(${(0.75 + on * 0.25).toFixed(3)}) rotate(${spin.toFixed(2)}deg)`;
  });
  return (
    <li
      className="topic"
      data-size={size}
      style={{ rotate: `${tilt}deg`, zIndex: found ? 0 : 1 }}
    >
      {name}
      <motion.span
        className="topic-lit"
        data-tone={tone ?? "ivory"}
        style={{ opacity, transform }}
        aria-hidden="true"
      >
        {name}
      </motion.span>
    </li>
  );
}

/** The honest question a buyer asks, answered by showing it. */
export function WhyNotSearch() {
  const ref = useRef<HTMLElement>(null);
  const p = useSceneProgress(ref);
  const query = useTransform(() => typed(p.get(), SEARCHES));
  const barOpacity = useTransform(() => 1 - span(p.get(), TURN, TURN + 0.05));
  const barScale = useTransform(
    () => 1 - span(p.get(), TURN, TURN + 0.06) * 0.4,
  );
  // With the search box gone, the topics move up and grow into its room.
  const rise = useTransform(
    () => `0 ${(span(p.get(), TURN, TURN + 0.12) * -4).toFixed(2)}svh`,
  );
  const grow = useTransform(() => 1 + span(p.get(), TURN, TURN + 0.12) * 0.07);

  return (
    <section className="search" ref={ref} data-ground="black">
      <div className="scene-pin">
        <div className="search-beats">
          <Beat
            p={p}
            from={-0.1}
            to={0.18}
            title="Why not just search?"
            detail="You can. The app is free."
          />
          <Beat
            p={p}
            from={0.23}
            to={0.54}
            title="Search finds what you ask about."
            detail="You have to know the words, and keep coming back."
          />
          <Beat
            p={p}
            from={0.64}
            to={2}
            title={
              <>
                It can’t guess what you <em>never asked.</em>
              </>
            }
            detail="We start from your business, not from your search."
          />
        </div>

        <motion.div
          className="search-bar"
          style={{ opacity: barOpacity, scale: barScale }}
          aria-hidden="true"
        >
          <svg viewBox="0 0 40 40">
            <path
              d="M17 5a12 12 0 1 1 0 24a12 12 0 0 1 0-24ZM26 26l9 9"
              fill="none"
              stroke="currentColor"
              strokeWidth="5"
              strokeLinecap="round"
            />
          </svg>
          <motion.span>{query}</motion.span>
          <i />
        </motion.div>

        <motion.div className="topics" style={{ translate: rise, scale: grow }}>
          <ul>
            {TOPICS.map((topic, index) => (
              <Topic key={topic.name} p={p} index={index} {...topic} />
            ))}
          </ul>
          <p>Example topics</p>
        </motion.div>
      </div>
    </section>
  );
}
