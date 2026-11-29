"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { useMotionValueEvent } from "motion/react";
import posthog from "posthog-js";

import type { AlertId } from "./alert-steps";
import icon from "../../../../public/home/app-icon.png";
import { ALERTS, alertStep, alertView } from "./alert-steps";
import { Phone, useSceneProgress } from "./parts";
import { STACKED_QUERY } from "./stage-geometry";

const noChange = () => () => undefined;
const readToday = () =>
  new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
// The server cannot know the visitor's date.
const blankDay = () => "\u00a0";

function Moon() {
  return (
    <svg className="moon" viewBox="0 0 100 100" aria-hidden="true">
      <path
        d="M62 8C36 10 17 32 19 56s25 40 50 36c9-1 16-5 21-10C62 86 40 68 40 44 40 28 48 15 62 8z"
        fill="var(--accent)"
      />
      <path
        d="M78 22v14M71 29h14M84 54v8M80 58h8"
        stroke="#fff"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * "Know when it moves": a lock screen that fills with the app's alerts as the
 * reader scrolls, then goes quiet for the night. The switches work.
 */
export function Alerts() {
  const ref = useRef<HTMLElement>(null);
  const progress = useSceneProgress(ref);
  const [step, setStep] = useState(0);
  const [still, setStill] = useState(false);
  const [chosen, setChosen] = useState<Partial<Record<AlertId, boolean>>>({});
  const today = useSyncExternalStore(noChange, readToday, blankDay);

  useMotionValueEvent(progress, "change", (part) => setStep(alertStep(part)));
  useEffect(() => {
    const query = window.matchMedia(STACKED_QUERY);
    const read = () => setStill(query.matches);
    read();
    query.addEventListener("change", read);
    return () => query.removeEventListener("change", read);
  }, []);

  const view = alertView(step, chosen, still);
  const flip = (id: AlertId) => {
    setChosen({ ...chosen, [id]: !view.switches[id] });
    posthog.capture("home_alert_tried", { alert: id });
  };

  return (
    <section
      className="alerts"
      id="alerts"
      ref={ref}
      data-ground="black"
      aria-labelledby="alerts-title"
    >
      <div className="alerts-pin">
        <div className="alerts-words">
          <h2 id="alerts-title">Know when it moves.</h2>
          <p>Follow a bill, and your phone tells you when it takes a step.</p>
        </div>

        <div className="alerts-phone">
          <Phone>
            <div className="lock" data-night={view.night}>
              <p className="lock-date">{today}</p>
              <p className="lock-time">{view.night ? "10:30" : "9:41"}</p>
              <ul className="banners">
                {ALERTS.map((alert) => {
                  const on = view.showing.includes(alert.id);
                  return (
                    <li key={alert.id} data-on={on} aria-hidden={!on}>
                      <Image src={icon} alt="" width={40} height={40} />
                      <div>
                        <strong>{alert.title}</strong>
                        <span>{alert.body}</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <div className="quiet" aria-hidden={!view.night}>
                <Moon />
                <p>
                  <strong>Quiet hours</strong>
                  Alerts wait until 7:00 AM.
                </p>
              </div>
              <Image
                className="lock-art"
                src="/home/capitol.svg"
                alt=""
                width={300}
                height={300}
              />
            </div>
          </Phone>
          <p className="example">Example alerts</p>
        </div>

        <div className="switches" role="group" aria-label="Choose your alerts">
          {[
            ...ALERTS.map(({ id, choice }) => ({ id, choice, when: null })),
            {
              id: "quiet" as const,
              choice: "Quiet at night",
              when: "10 PM to 7 AM",
            },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              role="switch"
              aria-checked={view.switches[item.id]}
              onClick={() => flip(item.id)}
            >
              <span>
                {item.choice}
                {item.when ? <small>{item.when}</small> : null}
              </span>
              <i aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
