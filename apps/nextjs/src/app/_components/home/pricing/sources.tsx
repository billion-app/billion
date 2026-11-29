"use client";

import type { MotionValue } from "motion/react";
import { useRef } from "react";
import Image from "next/image";
import { motion, useTransform } from "motion/react";

import { useSceneProgress } from "../parts";
import { span } from "./motion";
import { CityHall, CountyHouse, StateHouse } from "./places";

const PLACES = [
  {
    name: "City.",
    detail: "What your city decides.",
    colour: "ivory",
    art: <CityHall />,
  },
  {
    name: "County.",
    detail: "What your county decides.",
    colour: "accent",
    art: <CountyHouse />,
  },
  {
    name: "State.",
    detail: "What California decides.",
    colour: "tangerine",
    art: <StateHouse />,
  },
  {
    name: "Nation.",
    detail: "What changes in federal rules.",
    colour: "leaf",
    art: <Image src="/home/capitol.svg" alt="" width={720} height={720} />,
  },
];

/** Where card `index` begins to slide in. The first is already there. */
const entry = (index: number) => 0.06 + (index - 1) * 0.27;

/** One card of the deck: it slides up, then sinks back as the next arrives. */
function Card({
  p,
  index,
  place,
}: {
  p: MotionValue<number>;
  index: number;
  place: (typeof PLACES)[number];
}) {
  const transform = useTransform(() => {
    const enter = index ? span(p.get(), entry(index), entry(index) + 0.17) : 1;
    let covered = 0;
    for (let next = index + 1; next < PLACES.length; next++)
      covered += span(p.get(), entry(next), entry(next) + 0.17);
    return `translateY(calc(${((1 - enter) * 110).toFixed(2)}svh - ${(covered * 20).toFixed(2)}px)) rotate(${((1 - enter) * (index % 2 ? 7 : -7)).toFixed(2)}deg) scale(${(1 - covered * 0.045).toFixed(4)})`;
  });
  const art = useTransform(() =>
    index ? span(p.get(), entry(index) + 0.05, entry(index) + 0.22) : 1,
  );
  const artY = useTransform(() => (1 - art.get()) * 120);

  return (
    <motion.li className="place" data-tone={place.colour} style={{ transform }}>
      <div className="place-words">
        <h3>{place.name}</h3>
        <p>{place.detail}</p>
      </div>
      <motion.div className="place-art" style={{ y: artY }}>
        {place.art}
      </motion.div>
    </motion.li>
  );
}

/** First thing you get: official sources, from your street to the nation. */
export function Sources() {
  const ref = useRef<HTMLElement>(null);
  const p = useSceneProgress(ref);

  return (
    <section
      className="sources"
      id="gets"
      ref={ref}
      data-ground="black"
      aria-labelledby="sources-title"
    >
      <div className="scene-pin">
        <h2 id="sources-title">
          <span className="step">1</span> We watch the official sources.
        </h2>
        <ol className="deck">
          {PLACES.map((place, index) => (
            <Card key={place.name} p={p} index={index} place={place} />
          ))}
        </ol>
        <p className="sources-note">
          We agree the exact list and topics with you first.
        </p>
      </div>
    </section>
  );
}
