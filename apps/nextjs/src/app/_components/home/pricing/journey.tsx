"use client";

import type { MotionValue } from "motion/react";
import { useRef } from "react";
import { motion, useTransform } from "motion/react";

import { useSceneProgress } from "../parts";
import { Beat } from "./beat";
import { land, scatter, span } from "./motion";

const SAMPLE_SOURCE =
  "https://www.gov.ca.gov/2025/10/09/governor-newsom-signs-new-laws-to-help-restaurant-owners-keep-california-cooking/";

/** The parts of one alert, written from a real announcement. */
const FIELDS = [
  {
    label: "What changed",
    text: "A California law, AB 671, lets licensed architects and engineers certify their own simple plans. Using it is optional. Inspections and safety checks still apply.",
  },
  { label: "Where it stands", text: "Approved. The Governor signed it." },
  { label: "When it starts", text: "The announcement does not say." },
  {
    label: "Why it may matter to you",
    text: "It may help if you run a small, independent restaurant and plan to remodel.",
  },
];

const SLIPS = 44;

/** One change in the pile. It drifts in, then falls out of the way. */
function Slip({ p, index }: { p: MotionValue<number>; index: number }) {
  const x = (scatter(index, 1) - 0.5) * 104;
  const y = (scatter(index, 2) - 0.5) * 78;
  const turn = (scatter(index, 3) - 0.5) * 50;
  const when = scatter(index, 4);
  const transform = useTransform(() => {
    const enter = land(p.get(), when * 0.07, when * 0.07 + 0.08);
    const fall = span(p.get(), 0.17 + when * 0.07, 0.29 + when * 0.07);
    return `translate(${(x * (1.5 - enter / 2)).toFixed(2)}vw, ${(y * (1.5 - enter / 2) + fall * fall * 130).toFixed(2)}svh) rotate(${(turn + fall * turn * 3).toFixed(2)}deg) scale(${Math.max(0, enter).toFixed(3)})`;
  });
  return (
    <motion.span className="slip" style={{ transform }}>
      <i />
      <i />
      <i />
    </motion.span>
  );
}

/** One field of the sample, swept in as the reader scrolls. */
function Field({
  p,
  index,
  label,
  text,
}: {
  p: MotionValue<number>;
  index: number;
  label: string;
  text: string;
}) {
  const at = 0.62 + index * 0.065;
  const clip = useTransform(
    () =>
      `inset(0 ${((1 - span(p.get(), at, at + 0.07)) * 100).toFixed(2)}% 0 0)`,
  );
  const bar = useTransform(() => 1 - span(p.get(), at, at + 0.04));
  return (
    <div className="field">
      <motion.span className="field-bar" style={{ opacity: bar }} />
      <motion.div style={{ clipPath: clip }}>
        <dt>{label}</dt>
        <dd>{text}</dd>
      </motion.div>
    </div>
  );
}

/**
 * Follows one alert: a pile of changes, the one that matters, a person's check,
 * then the finished alert a reader can actually read.
 */
export function Journey() {
  const ref = useRef<HTMLElement>(null);
  const p = useSceneProgress(ref);

  const sheet = useTransform(() => {
    const found = span(p.get(), 0.24, 0.4);
    const jolt =
      p.get() > 0.52 && p.get() < 0.57
        ? Math.sin((p.get() - 0.52) * 520) * (0.57 - p.get()) * 220
        : 0;
    return `translateY(${(jolt + (1 - found) * -6).toFixed(2)}px) rotate(${((1 - found) * -11).toFixed(2)}deg) scale(${(0.18 + 0.82 * found).toFixed(4)})`;
  });
  const sheetOpacity = useTransform(() => span(p.get(), 0.08, 0.13));
  const stamp = useTransform(() => {
    const hit = span(p.get(), 0.46, 0.52);
    const aside = span(p.get(), 0.58, 0.66);
    return `translate(-50%, -50%) rotate(${(-14 + (1 - hit) * 30).toFixed(2)}deg) scale(${((1 + (1 - hit) * 2.6) * (1 - aside * 0.5)).toFixed(4)})`;
  });
  // From the middle of the sheet to its lower corner, clear of the words.
  const stampLeft = useTransform(
    () => `${(50 + span(p.get(), 0.58, 0.66) * 40).toFixed(2)}%`,
  );
  const stampTop = useTransform(
    () => `${(50 + span(p.get(), 0.58, 0.66) * 47).toFixed(2)}%`,
  );
  const stampOpacity = useTransform(() => span(p.get(), 0.45, 0.49));
  const source = useTransform(() => span(p.get(), 0.88, 0.93));
  const sourceEvents = useTransform(() => (p.get() > 0.9 ? "auto" : "none"));

  return (
    <section className="journey" ref={ref} data-ground="black">
      <div className="scene-pin">
        <div className="slips" aria-hidden="true">
          {Array.from({ length: SLIPS }, (_, index) => (
            <Slip key={index} p={p} index={index} />
          ))}
        </div>

        <div className="journey-beats">
          <Beat
            p={p}
            from={-0.1}
            to={0.18}
            step={2}
            title="Lots of things change."
            detail="Most of them have nothing to do with you."
          />
          <Beat
            p={p}
            from={0.25}
            to={0.39}
            step={2}
            title="You get the ones that matter."
            detail="An alert when a rule that touches your business changes."
          />
          <Beat
            p={p}
            from={0.43}
            to={0.56}
            step={3}
            title="A person checks it."
            detail="Before it ever reaches you."
          />
          <Beat
            p={p}
            from={0.6}
            to={2}
            step={4}
            title="You read it in plain English."
            detail="With the official source, one tap away."
          />
        </div>

        <motion.figure
          className="sheet"
          style={{ transform: sheet, opacity: sheetOpacity }}
        >
          <figcaption>Sample alert</figcaption>
          <h3>A faster permit path for small restaurants that remodel</h3>
          <dl>
            {FIELDS.map((field, index) => (
              <Field key={field.label} p={p} index={index} {...field} />
            ))}
          </dl>
          <motion.a
            href={SAMPLE_SOURCE}
            target="_blank"
            rel="noopener noreferrer"
            style={{ opacity: source, pointerEvents: sourceEvents }}
          >
            Source: Governor of California, October 9, 2025
          </motion.a>
          <motion.span
            className="stamp"
            style={{
              transform: stamp,
              opacity: stampOpacity,
              left: stampLeft,
              top: stampTop,
            }}
            aria-hidden="true"
          >
            Checked
            <small>by a person</small>
          </motion.span>
        </motion.figure>
      </div>
    </section>
  );
}
