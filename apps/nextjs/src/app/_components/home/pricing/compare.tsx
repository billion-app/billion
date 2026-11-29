"use client";

import { motion } from "motion/react";

/**
 * Free and paid, answered in the same order. The free column must match the
 * app: check the scraper registry and the alert delivery code before editing.
 */
const QUESTIONS = [
  "Who does the looking?",
  "What reaches you?",
  "County and agency rules?",
  "Who checks it?",
];

const PLANS = [
  {
    name: "Free app",
    price: "$0",
    colour: "ivory",
    from: -1,
    answers: [
      "You do.",
      "Updates on what you follow, plus new presidential orders and bills in Congress.",
      "County government and agency rules are not in the app.",
      "AI writes the explanations. You check the original.",
    ],
  },
  {
    name: "Business alerts",
    price: "$79 a month",
    colour: "accent",
    from: 1,
    answers: [
      "We do.",
      "Changes that matter to your kind of business.",
      "Watched, from the list of sources we agree with you.",
      "A person checks each alert, and sends corrections.",
    ],
  },
];

export function Compare() {
  return (
    <section className="compare" data-ground="black" aria-labelledby="compare">
      <h2 id="compare">
        The app helps you look. <span>Alerts do the looking.</span>
      </h2>
      <div className="compare-plans">
        {PLANS.map((plan) => (
          <motion.article
            key={plan.name}
            data-tone={plan.colour}
            initial={{ x: plan.from * 90, rotate: plan.from * 5, opacity: 0 }}
            whileInView={{ x: 0, rotate: 0, opacity: 1 }}
            viewport={{ once: true, margin: "0px 0px -20% 0px" }}
            transition={{ type: "spring", stiffness: 80, damping: 15 }}
          >
            <h3>{plan.name}</h3>
            <p className="compare-price">{plan.price}</p>
            <dl>
              {QUESTIONS.map((question, index) => (
                <div key={question}>
                  <dt>{question}</dt>
                  <dd>{plan.answers[index]}</dd>
                </div>
              ))}
            </dl>
          </motion.article>
        ))}
      </div>
      <p className="compare-honest">
        Know what to search for, and happy to check every week? Keep the free
        app. It is yours.
      </p>
    </section>
  );
}
