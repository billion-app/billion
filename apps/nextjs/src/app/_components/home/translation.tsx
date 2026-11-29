"use client";

import type { MotionValue } from "motion/react";
import { useRef } from "react";
import { motion, useTransform } from "motion/react";

import { useSceneProgress } from "./parts";

/**
 * Section 2 of H.R. 6213 as reported by committee (unchanged from the
 * introduced bill), word for word. Only the LaTeX-style
 * quote marks are set as curly quotes. The plain sentence beside it is Billion's
 * own explanation and must stay labelled that way.
 */
const SOURCE_URL =
  "https://www.govinfo.gov/content/pkg/BILLS-119hr6213rh/html/BILLS-119hr6213rh.htm";

/** A highlighter pass over the words that carry the meaning. */
function Marked({
  progress,
  from,
  children,
}: {
  progress: MotionValue<number>;
  from: number;
  children: string;
}) {
  const width = useTransform(progress, [from, from + 0.13], ["0%", "100%"]);
  return (
    <motion.mark style={{ "--ink": width } as Record<string, typeof width>}>
      {children}
    </motion.mark>
  );
}

export function Translation() {
  const ref = useRef<HTMLElement>(null);
  const p = useSceneProgress(ref);
  // The official wording fades back around the marks, then leaves.
  const dim = useTransform(p, [0.12, 0.34], [0.92, 0.22]);
  // The official words are fully gone before the plain ones arrive.
  const lawOpacity = useTransform(p, [0.44, 0.54], [1, 0]);
  const lawScale = useTransform(p, [0.44, 0.56], [1, 0.86]);
  const lawY = useTransform(p, [0.44, 0.56], ["0svh", "-14svh"]);
  const plainOpacity = useTransform(p, [0.54, 0.66], [0, 1]);
  const plainY = useTransform(p, [0.54, 0.72], ["18svh", "0svh"]);
  const plainEvents = useTransform(p, (v) => (v > 0.62 ? "auto" : "none"));
  const stroke = useTransform(
    p,
    [0.72, 0.84],
    ["inset(0 100% 0 0)", "inset(0 0% 0 0)"],
  );

  return (
    <section
      className="translate"
      id="plain"
      ref={ref}
      data-ground="black"
      aria-label="From official wording to plain English"
    >
      <div className="translate-pin">
        <motion.figure
          className="law-words"
          style={
            {
              opacity: lawOpacity,
              scale: lawScale,
              y: lawY,
              "--dim": dim,
            } as unknown as React.CSSProperties
          }
        >
          <figcaption>The bill says</figcaption>
          <blockquote cite={SOURCE_URL}>
            The Secretary of Labor{" "}
            <Marked progress={p} from={0.14}>
              may not finalize, implement, or enforce
            </Marked>{" "}
            the proposed standard titled “
            <Marked progress={p} from={0.25}>
              Heat Injury and Illness Prevention
            </Marked>{" "}
            in Outdoor and Indoor Work Settings” published by the Occupational
            Safety and Health Administration in the Federal Register on August
            30, 2024 (89 Fed. Reg. 70698), or any substantially similar
            standard.
          </blockquote>
        </motion.figure>

        <motion.div
          className="plain-words"
          style={{
            opacity: plainOpacity,
            y: plainY,
            pointerEvents: plainEvents,
          }}
        >
          <p className="says">Billion says</p>
          <h2>
            It would{" "}
            <span className="inked">
              block
              <motion.svg
                className="underline"
                viewBox="0 0 300 24"
                preserveAspectRatio="none"
                aria-hidden="true"
                style={{ clipPath: stroke }}
              >
                <path d="M3 17C52 8 138 3 214 5c34 1 62 3 83 7 1 1 0 2-2 2-58-4-126-2-187 5-34 4-70 6-101 4-5 0-7-4-4-6z" />
              </motion.svg>
            </span>{" "}
            a new heat-safety rule for workers.
          </h2>
          <p className="proof">
            <span>H.R. 6213 · Proposed, not law</span>
            <span>
              AI writes our explanations.{" "}
              <a href={SOURCE_URL} target="_blank" rel="noopener noreferrer">
                Check the official text
              </a>
            </span>
          </p>
        </motion.div>
      </div>
    </section>
  );
}
