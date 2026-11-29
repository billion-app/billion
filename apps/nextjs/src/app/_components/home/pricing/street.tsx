"use client";

import type { MotionValue } from "motion/react";
import { useRef } from "react";
import { motion, useTransform } from "motion/react";

import { Arrow, useSceneProgress } from "../parts";
import { scatter, span } from "./motion";

/** The far skyline: left edge, width and height of each block. */
const SKYLINE = [
  [-640, 170, 230],
  [-480, 110, 160],
  [-380, 150, 290],
  [-240, 200, 180],
  [-60, 90, 260],
  [0, 150, 190],
  [140, 90, 280],
  [225, 170, 150],
  [390, 100, 240],
  [1090, 130, 260],
  [1210, 100, 170],
  [1300, 150, 300],
  [1440, 180, 200],
  [1610, 90, 250],
  [1690, 190, 160],
  [1870, 120, 280],
  [1980, 260, 210],
] as const;

/** One window that turns gold as the reader scrolls. */
function Lit({
  p,
  at,
  x,
  y,
  width = 18,
  height = 30,
}: {
  p: MotionValue<number>;
  at: number;
  x: number;
  y: number;
  width?: number;
  height?: number;
}) {
  const opacity = useTransform(() => span(p.get(), at, at + 0.08));
  return (
    <motion.rect
      x={x}
      y={y}
      width={width}
      height={height}
      rx="4"
      fill="#ffd60a"
      style={{ opacity }}
    />
  );
}

/** A drawn evening street: the city behind, one shop in front. */
function StreetArt({ p }: { p: MotionValue<number> }) {
  // Each layer grows at its own pace, so the camera seems to walk forward.
  const far = useTransform(() => 1 + p.get() * 0.12);
  const hall = useTransform(() => 1 + p.get() * 0.28);
  const shop = useTransform(() => 1 + p.get() * 0.62);
  const moon = useTransform(() => -p.get() * 90);
  // Grow every layer from the middle of the ground, not from its own middle.
  const anchor = {
    transformBox: "view-box",
    originX: "800px",
    originY: "700px",
  } as const;

  return (
    <svg
      className="street"
      viewBox="0 0 1600 700"
      preserveAspectRatio="xMidYMax meet"
      aria-hidden="true"
    >
      <motion.g style={{ y: moon }}>
        <circle cx="1085" cy="175" r="42" fill="#f4ecda" />
        <circle cx="1104" cy="162" r="37" fill="#000" />
      </motion.g>

      <motion.g style={{ scale: far, ...anchor }}>
        {SKYLINE.map(([x, width, height], block) => (
          <g key={x}>
            <rect
              x={x}
              y={660 - height}
              width={width}
              height={height}
              rx="8"
              fill="#1b1810"
            />
            {Array.from({ length: 6 }, (_, index) => (
              <Lit
                key={index}
                p={p}
                at={0.08 + scatter(block * 6 + index, 2) * 0.6}
                x={x + 18 + (index % 2) * (width - 52)}
                y={690 - height + Math.floor(index / 2) * 46}
                width={14}
                height={22}
              />
            ))}
          </g>
        ))}
      </motion.g>

      <motion.g style={{ scale: hall, ...anchor }}>
        {/* City hall: wings, columns, a dome and its flag. */}
        <rect x="797" y="60" width="6" height="80" fill="#8d836a" />
        <path d="M803 64h62l-16 20 16 20h-62z" fill="#ffd60a" />
        <path
          d="M690 270C690 190 740 136 800 136S910 190 910 270Z"
          fill="#d8ccae"
        />
        <rect x="668" y="266" width="264" height="26" rx="6" fill="#f4ecda" />
        <rect x="560" y="292" width="480" height="368" fill="#bfb293" />
        <path d="M600 372L800 300L1000 372Z" fill="#f4ecda" />
        <circle cx="800" cy="346" r="17" fill="#d9b514" />
        <rect x="590" y="372" width="420" height="22" fill="#f4ecda" />
        {Array.from({ length: 9 }, (_, index) => (
          <rect
            key={index}
            x={602 + index * 47}
            y="394"
            width="20"
            height="266"
            fill="#f4ecda"
          />
        ))}
        {Array.from({ length: 8 }, (_, index) => (
          <Lit
            key={index}
            p={p}
            at={0.14 + index * 0.05}
            x={628 + index * 47}
            y={418}
            height={44}
          />
        ))}
        {[745, 791, 837].map((x, index) => (
          <Lit
            key={x}
            p={p}
            at={0.5 + index * 0.06}
            x={x}
            y={218}
            height={40}
          />
        ))}
      </motion.g>

      <motion.g style={{ scale: shop, ...anchor }}>
        <rect x="645" y="490" width="310" height="172" rx="10" fill="#f4ecda" />
        <rect x="668" y="466" width="264" height="40" rx="10" fill="#000" />
        <text
          x="800"
          y="494"
          textAnchor="middle"
          fontSize="22"
          fontWeight="800"
          fill="#ffd60a"
        >
          Your business
        </text>
        {Array.from({ length: 8 }, (_, index) => (
          <path
            key={index}
            d={`M${633 + index * 41.75} 512h41.75v34a20.87 20.87 0 0 1-41.75 0z`}
            fill={index % 2 ? "#fff" : "#ffd60a"}
          />
        ))}
        <rect x="666" y="576" width="170" height="68" rx="8" fill="#ffe866" />
        <path d="M751 576v68M666 610h170" stroke="#b8860b" strokeWidth="5" />
        <rect x="862" y="574" width="70" height="88" rx="8" fill="#b8860b" />
        <circle cx="876" cy="620" r="5" fill="#fff" />
      </motion.g>

      <rect x="-900" y="658" width="3400" height="120" fill="#2a2517" />
    </svg>
  );
}

/** The opening: what this is and what it costs, over the street. */
export function Street() {
  const ref = useRef<HTMLElement>(null);
  const p = useSceneProgress(ref);
  const leave = useTransform(() => 1 - span(p.get(), 0.4, 0.6));
  const lift = useTransform(() => span(p.get(), 0.4, 0.6) * -80);
  const arrive = useTransform(() => span(p.get(), 0.62, 0.8));
  const rise = useTransform(() => (1 - span(p.get(), 0.62, 0.8)) * 70);
  const events = useTransform(() => (p.get() < 0.5 ? "auto" : "none"));

  return (
    <section
      className="street-scene"
      ref={ref}
      data-ground="black"
      aria-labelledby="street-title"
    >
      <div className="scene-pin">
        <StreetArt p={p} />
        <motion.div
          className="street-words"
          style={{ opacity: leave, y: lift, pointerEvents: events }}
        >
          <h1 id="street-title">
            <span>Rules change.</span>
            <span className="gold">We watch.</span>
          </h1>
          <p>
            Local rule alerts for your business. $79 a month for each location.
          </p>
          <a className="pill pill-solid" href="#gets">
            See what you get <Arrow />
          </a>
        </motion.div>
        <motion.p className="street-next" style={{ opacity: arrive, y: rise }}>
          Here is what $79 a month gets you.
        </motion.p>
      </div>
    </section>
  );
}
