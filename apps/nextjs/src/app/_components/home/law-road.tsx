"use client";

import type { MotionValue } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useScroll, useTransform } from "motion/react";

import { LAW_STEPS, LawArt } from "./law-art";

/** The road starts level with the first drawing and weaves to the last. */
const ROAD = "M0 50C35 96 65 96 100 50S165 4 200 50S265 96 300 50S365 4 400 50";

interface Track {
  /** How far the track can slide. */
  distance: number;
  width: number;
  view: number;
  /** The road's left edge and length along the track. */
  roadLeft: number;
  roadWidth: number;
  centres: number[];
}

const EMPTY: Track = {
  distance: 0,
  width: 0,
  view: 1,
  roadLeft: 0,
  roadWidth: 1,
  centres: [],
};

function Station({
  index,
  slide,
  track,
}: {
  index: number;
  /** Pixels the track has moved. */
  slide: MotionValue<number>;
  track: MotionValue<Track>;
}) {
  // 0 in the middle of the screen, 1 a whole station away.
  const away = useTransform(() => {
    const { centres, view } = track.get();
    const centre = centres[index];
    if (centre === undefined) return 0;
    const gap = Math.abs(centre - slide.get() - view / 2);
    return Math.min(1, gap / (view * 0.55));
  });
  const scale = useTransform(away, [0, 1], [1, 0.66]);
  const opacity = useTransform(away, [0.45, 1], [1, 0.32]);
  const step = LAW_STEPS[index];
  if (!step) return null;

  return (
    <li>
      <motion.div className="medal" style={{ scale }}>
        <LawArt step={index} />
      </motion.div>
      <motion.div className="station-words" style={{ opacity }}>
        <h3>{step.title}</h3>
        <p>{step.words}</p>
      </motion.div>
    </li>
  );
}

/**
 * A bill's trip to law. Scrolling down carries the reader along the road, one
 * large drawing at a time, and the theme colour paints the road behind them.
 */
export function LawRoad() {
  const section = useRef<HTMLElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const road = useRef<SVGSVGElement>(null);
  const track = useMotionValue<Track>(EMPTY);
  const [distance, setDistance] = useState(0);
  const slide = useMotionValue(0);
  const paint = useMotionValue("inset(-60px 100% -60px 0)");
  const { scrollYProgress } = useScroll({
    target: section,
    offset: ["start start", "end end"],
  });
  const x = useTransform(slide, (moved) => -moved);

  useEffect(() => {
    const place = (progress: number) => {
      const { distance, view, roadLeft, roadWidth } = track.get();
      const moved = progress * distance;
      slide.set(moved);
      // Painted as far as the middle of the screen.
      const painted = Math.min(
        1,
        Math.max(0, (moved + view / 2 - roadLeft) / roadWidth),
      );
      paint.set(`inset(-60px ${(1 - painted) * 100}% -60px 0)`);
    };
    const measure = () => {
      const element = rail.current;
      const line = road.current;
      if (!element || !line) return;
      const view = element.parentElement?.clientWidth ?? window.innerWidth;
      const width = element.scrollWidth;
      const next = {
        view,
        width,
        distance: Math.max(0, width - view),
        roadLeft:
          line.getBoundingClientRect().left -
          element.getBoundingClientRect().left,
        roadWidth: line.getBoundingClientRect().width || 1,
        centres: [...element.querySelectorAll("li")].map(
          (item) => item.offsetLeft + item.offsetWidth / 2,
        ),
      };
      track.set(next);
      setDistance(next.distance);
      place(scrollYProgress.get());
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (rail.current) observer.observe(rail.current);
    window.addEventListener("resize", measure);
    const stop = scrollYProgress.on("change", place);
    return () => {
      stop();
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [paint, scrollYProgress, slide, track]);

  return (
    <section
      className="law"
      ref={section}
      data-ground="black"
      aria-labelledby="law-title"
      style={{ "--travel": `${distance}px` } as React.CSSProperties}
    >
      <div className="law-pin">
        <motion.div className="law-rail" ref={rail} style={{ x }}>
          <div className="law-head">
            <h2 id="law-title">How a bill becomes law.</h2>
            <p>Billion shows you how far each one has got.</p>
          </div>
          <svg
            className="road-line"
            ref={road}
            viewBox="0 0 400 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path d={ROAD} className="road-bed" />
            <path d={ROAD} className="road-dashes" />
            <motion.path
              d={ROAD}
              className="road-ink"
              style={{ clipPath: paint }}
            />
          </svg>
          <ol>
            {LAW_STEPS.map((step, index) => (
              <Station
                key={step.title}
                index={index}
                slide={slide}
                track={track}
              />
            ))}
          </ol>
        </motion.div>
      </div>
    </section>
  );
}
