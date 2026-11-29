"use client";

import { motion } from "motion/react";

const SETTLE = { type: "spring", stiffness: 90, damping: 14 } as const;
const SEEN = { once: true, margin: "0px 0px -18% 0px" } as const;

/** Three pages that fan out like a hand of cards. */
function Summary() {
  return (
    <motion.svg
      viewBox="0 0 400 280"
      aria-hidden="true"
      initial="closed"
      whileInView="open"
      viewport={SEEN}
    >
      {[
        { turn: -19, fill: "#d8ccae" },
        { turn: 0, fill: "#f4ecda" },
        { turn: 19, fill: "#fff" },
      ].map(({ turn, fill }, index) => (
        <motion.g
          key={turn}
          style={{
            transformBox: "view-box",
            originX: "200px",
            originY: "330px",
          }}
          variants={{ closed: { rotate: 0 }, open: { rotate: turn } }}
          transition={{ ...SETTLE, delay: 0.2 + index * 0.08 }}
        >
          <rect x="130" y="40" width="140" height="196" rx="14" fill={fill} />
          <path
            d="M152 76h70M152 108h96M152 134h96M152 160h74M152 186h90"
            stroke="#000"
            strokeWidth="9"
            strokeLinecap="round"
            opacity="0.82"
          />
        </motion.g>
      ))}
    </motion.svg>
  );
}

/** A wrong line struck out, a right one written under it, then a tick. */
function Correction() {
  const draw = (delay: number) => ({
    initial: { pathLength: 0, opacity: 0 },
    whileInView: { pathLength: 1, opacity: 1 },
    viewport: SEEN,
    transition: { duration: 0.6, delay },
  });
  return (
    <svg viewBox="0 0 400 280" aria-hidden="true">
      <rect x="62" y="34" width="276" height="212" rx="20" fill="#fff" />
      <path
        d="M96 86h168M96 118h120"
        stroke="#b9b2a0"
        strokeWidth="13"
        strokeLinecap="round"
      />
      <motion.path
        d="M86 120Q160 106 238 114"
        fill="none"
        stroke="#ff6f4f"
        strokeWidth="9"
        strokeLinecap="round"
        {...draw(0.3)}
      />
      <motion.path
        d="M96 164h190M96 196h132"
        stroke="#000"
        strokeWidth="13"
        strokeLinecap="round"
        {...draw(0.9)}
      />
      <motion.g
        initial={{ scale: 0 }}
        whileInView={{ scale: 1 }}
        viewport={SEEN}
        transition={{ ...SETTLE, delay: 1.4 }}
        style={{
          transformBox: "view-box",
          originX: "320px",
          originY: "214px",
        }}
      >
        <circle cx="320" cy="214" r="42" fill="#000" />
        <path
          d="M300 215l14 14 27-30"
          fill="none"
          stroke="#ffd60a"
          strokeWidth="11"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </motion.g>
    </svg>
  );
}

const CARDS = [
  {
    title: "A regular summary.",
    detail: "The wider picture, on a schedule we agree with you.",
    colour: "tangerine",
    art: <Summary />,
    tilt: -5,
  },
  {
    title: "Corrections.",
    detail: "If we get something wrong, we tell you and fix it.",
    colour: "leaf",
    art: <Correction />,
    tilt: 5,
  },
];

export function Extras() {
  return (
    <section className="extras" data-ground="black" aria-labelledby="extras">
      <h2 id="extras">
        <span className="step">5</span> And it keeps going.
      </h2>
      <div className="extras-cards">
        {CARDS.map((card, index) => (
          <motion.article
            key={card.title}
            data-tone={card.colour}
            initial={{ y: 140, rotate: card.tilt * 2, opacity: 0 }}
            whileInView={{ y: 0, rotate: 0, opacity: 1 }}
            whileHover={{ y: -8, rotate: card.tilt / 4 }}
            viewport={SEEN}
            transition={{ ...SETTLE, delay: index * 0.12 }}
          >
            {card.art}
            <h3>{card.title}</h3>
            <p>{card.detail}</p>
          </motion.article>
        ))}
      </div>
    </section>
  );
}
