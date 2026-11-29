"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";

import billShot from "../../../../public/home/app-bill.webp";
import browseShot from "../../../../public/home/app-browse.webp";
import electionsShot from "../../../../public/home/app-elections.webp";
import { AppStoreLink, Arrow, Phone } from "./parts";
import { fieldAt, STACKED_QUERY, stagePage, windowCut } from "./stage-geometry";

/**
 * Three chapters around a phone that stays put. `ground` is the colour a
 * chapter wears when they are stacked; on wide screens the stage paints it.
 */
const CHAPTERS = [
  {
    id: "find",
    ground: "accent",
    title: "Find what affects you.",
    words:
      "Bills, presidential orders and court cases, in your state or across the country.",
    action: { label: "Browse the news", href: "/browse" },
    shot: browseShot,
    alt: "Billion’s Browse screen, where each bill is described in one everyday sentence",
  },
  {
    id: "understand",
    ground: "ivory",
    title: "Understand a bill.",
    words:
      "See what would change and who it affects. The original document is one tap away.",
    action: { label: "Read a bill", href: "/browse?type=bill" },
    shot: billShot,
    alt: "A bill about workplace heat safety in Billion, marked proposed and not law",
  },
  {
    id: "ballot",
    ground: "black",
    title: "Know your ballot.",
    words:
      "How to vote, what’s on the ballot and who is running. Starting with California.",
    action: null,
    shot: electionsShot,
    alt: "Billion’s California elections screen with four ways to vote",
  },
] as const;

/**
 * Moves the stage with the scroll. Each chapter owns a copy of the phone, fixed
 * in the same place and cut to the chapter's edges, so a new screen wipes in as
 * its chapter arrives. Behind them one gold field changes shape.
 */
function useStage() {
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const field = element.querySelector<HTMLElement>(".stage-field");
    const media = [...element.querySelectorAll<HTMLElement>(".stage-media")];
    const stacked = window.matchMedia(STACKED_QUERY);
    let frame = 0;

    const draw = () => {
      frame = 0;
      const first = media[0];
      if (stacked.matches || !field || !first) return;
      const box = element.getBoundingClientRect();
      const length = box.height / CHAPTERS.length;
      const t = -box.top / length;
      const view = {
        width: document.documentElement.clientWidth,
        height: window.innerHeight,
      };
      const phone = first.getBoundingClientRect();
      const shape = fieldAt(t, view, phone);
      // Never outside the stage, whatever shape it has.
      const top = Math.max(shape.top, box.top);
      const bottom = Math.max(shape.bottom, view.height - box.bottom);
      const gone = top + bottom >= view.height || shape.opacity === 0;
      field.style.visibility = gone ? "hidden" : "visible";
      field.style.opacity = String(shape.opacity);
      field.style.clipPath = `inset(${top}px ${shape.side}px ${bottom}px ${shape.side}px round ${shape.radius}px)`;

      media.forEach((item, index) => {
        const start = box.top + index * length;
        const cut = windowCut({ top: start, bottom: start + length }, phone);
        item.style.visibility = cut.hidden ? "hidden" : "visible";
        const screen = item.firstElementChild as HTMLElement | null;
        if (screen)
          screen.style.clipPath = `inset(${cut.top}px 0 ${cut.bottom}px 0 round ${phone.width * 0.155}px)`;
      });

      element.dataset.page = stagePage(t);
      element.dataset.ink = t < 1.5 ? "dark" : "light";
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(draw);
    };

    draw();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    stacked.addEventListener("change", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      stacked.removeEventListener("change", schedule);
    };
  }, []);

  return stage;
}

export function Chapters() {
  const stage = useStage();

  return (
    <div className="stage" ref={stage} data-stage data-page="black">
      <div className="stage-field" aria-hidden="true" />

      {CHAPTERS.map((chapter) => (
        <section
          className="chapter"
          key={chapter.id}
          id={chapter.id}
          data-ground={chapter.ground}
          aria-labelledby={`${chapter.id}-title`}
        >
          <h2 id={`${chapter.id}-title`}>{chapter.title}</h2>
          <div className="chapter-copy">
            <p>{chapter.words}</p>
            <div className="actions">
              {chapter.action ? (
                <Link className="pill pill-solid" href={chapter.action.href}>
                  {chapter.action.label} <Arrow />
                </Link>
              ) : (
                <AppStoreLink placement="ballot" className="pill pill-solid">
                  Get the app
                </AppStoreLink>
              )}
            </div>
          </div>

          <div className="stage-media" aria-hidden="true">
            <div className="stage-window">
              <Phone>
                <Image
                  src={chapter.shot}
                  alt=""
                  sizes="400px"
                  loading="eager"
                />
              </Phone>
            </div>
          </div>
          <p className="stage-alt sr-only">{chapter.alt}</p>

          <figure className="chapter-phone">
            <Phone>
              <Image
                src={chapter.shot}
                alt={chapter.alt}
                sizes="(max-width: 899px) 78vw, 400px"
              />
            </Phone>
          </figure>
        </section>
      ))}
    </div>
  );
}
