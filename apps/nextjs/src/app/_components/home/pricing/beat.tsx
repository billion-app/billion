"use client";

import type { MotionValue } from "motion/react";
import type { ReactNode } from "react";
import { motion, useTransform } from "motion/react";

import { span } from "./motion";

/** A headline that holds a pinned scene between two scroll positions. */
export function Beat({
  p,
  from,
  to,
  step,
  title,
  detail,
}: {
  p: MotionValue<number>;
  from: number;
  to: number;
  step?: number;
  title: ReactNode;
  detail: string;
}) {
  const opacity = useTransform(
    () => span(p.get(), from, from + 0.04) - span(p.get(), to, to + 0.04),
  );
  const y = useTransform(
    () =>
      (1 - span(p.get(), from, from + 0.05)) * 60 -
      span(p.get(), to, to + 0.05) * 60,
  );
  return (
    <motion.div className="beat" style={{ opacity, y }}>
      <h2>
        {step ? (
          <>
            <span className="step">{step}</span>{" "}
          </>
        ) : null}
        {title}
      </h2>
      <p>{detail}</p>
    </motion.div>
  );
}
