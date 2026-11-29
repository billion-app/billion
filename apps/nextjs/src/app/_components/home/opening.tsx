"use client";

import { useRef } from "react";
import Image from "next/image";
import { motion, useTransform } from "motion/react";

import homeShot from "../../../../public/home/app-home.webp";
import { AppStoreLink, Phone, useSceneProgress } from "./parts";

/**
 * The first screen: five very large words, with the phone waiting below them.
 * Scrolling lifts the phone to the middle as the words step back.
 */
export function Opening() {
  const ref = useRef<HTMLElement>(null);
  const p = useSceneProgress(ref);
  const wordsY = useTransform(p, [0, 0.45], ["0svh", "-5svh"]);
  const wordsScale = useTransform(p, [0, 0.45], [1, 0.8]);
  const wordsOpacity = useTransform(p, [0.04, 0.38], [1, 0]);
  const wordsEvents = useTransform(p, (v) => (v < 0.2 ? "auto" : "none"));
  const wordsShown = useTransform(p, (v) => (v < 0.4 ? "visible" : "hidden"));
  // The stylesheet says how low the phone waits on each screen size.
  const waiting = useTransform(p, [0, 0.74], [1, 0]);
  const phoneY = useTransform(
    waiting,
    (share) => `calc(${share} * var(--phone-start))`,
  );
  const phoneTip = useTransform(p, [0, 0.74], [24, 0]);

  return (
    <section
      className="opening"
      id="top"
      ref={ref}
      data-ground="black"
      aria-labelledby="top-title"
    >
      <div className="opening-pin">
        <motion.div
          className="opening-words"
          style={{
            y: wordsY,
            scale: wordsScale,
            opacity: wordsOpacity,
            pointerEvents: wordsEvents,
            visibility: wordsShown,
          }}
        >
          <h1 id="top-title">
            <span>Government,</span>{" "}
            <span className="gold">
              in plain <span className="keep">English.</span>
            </span>
          </h1>
          <div className="actions">
            <AppStoreLink placement="opening" className="pill pill-solid">
              Get the app
            </AppStoreLink>
          </div>
        </motion.div>
        <div className="opening-stage">
          <motion.div
            className="opening-phone"
            style={{ y: phoneY, rotateX: phoneTip }}
          >
            <Phone>
              <Image
                src={homeShot}
                alt="Billion’s home screen, showing how close several bills are to becoming law above a story about wildfire"
                sizes="(max-width: 700px) 76vw, 440px"
                priority
              />
            </Phone>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
