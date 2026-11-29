"use client";

import { useRef } from "react";
import { motion, useTransform } from "motion/react";

import { Arrow, useSceneProgress } from "../parts";
import { CoffeeCup } from "./coffee-cup";
import { span } from "./motion";

/** The address the support page publishes. */
export const ASK_URL =
  "mailto:thatxliner@gmail.com?subject=Local%20alerts%20for%20my%20business";

const LINES = [
  "City, county, state and federal sources",
  "Alerts when a rule that matters changes",
  "A person checking each one",
  "Plain English, with the official source",
  "A regular summary",
  "Corrections if we get it wrong",
];

/** Everything on one slip of paper, then the one small price under it. */
export function Receipt() {
  const ref = useRef<HTMLElement>(null);
  const p = useSceneProgress(ref, ["start end", "start start"]);
  // The paper feeds out of its slot as the block scrolls into place.
  const feed = useTransform(
    () => `translateY(${((span(p.get(), 0.2, 1) - 1) * 100).toFixed(2)}%)`,
  );
  const steam = useTransform(() => span(p.get(), 0.7, 1));

  return (
    <section
      className="receipt-scene"
      id="price"
      ref={ref}
      data-ground="accent"
      aria-labelledby="price-title"
    >
      <h2 id="price-title">All of it.</h2>

      <div className="printer">
        <span className="printer-slot" aria-hidden="true" />
        <div className="paper-window">
          <motion.div className="paper" style={{ transform: feed }}>
            <ul>
              {LINES.map((line) => (
                <li key={line}>
                  <span>{line}</span>
                  <b>Included</b>
                </li>
              ))}
            </ul>
            <p className="total">
              <strong>$79</strong>
              <span>a month for each location</span>
            </p>
            <div className="daily">
              <CoffeeCup steam={steam} />
              <p>
                About $2.60 a day.
                <small>Billed monthly.</small>
              </p>
            </div>
          </motion.div>
        </div>
      </div>

      <a className="pill pill-solid" href={ASK_URL}>
        Ask about local alerts <Arrow />
      </a>
      <p className="trial">
        We are starting with a few businesses in San Jose. A first trial can
        cost $49 a month for a set time that we agree on, then $79 a month.
      </p>
      <p className="limits">
        Before you pay, we agree which sources and topics we watch and how often
        we write. Alerts are not legal advice and cannot cover every rule.
      </p>
    </section>
  );
}
