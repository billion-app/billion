"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";

import { cn } from "@acme/ui";

import type { Accent } from "./accents";
import icon from "../../../../public/home/app-icon.png";
import { ACCENTS } from "./accents";
import { Alerts } from "./alerts";
import { Chapters } from "./chapters";
import { Closing } from "./closing";
import { LawRoad } from "./law-road";
import { Opening } from "./opening";
import { AppStoreLink } from "./parts";
import { STACKED_QUERY, stageGround } from "./stage-geometry";
import { Team } from "./team";
import { Themes } from "./themes";
import { Translation } from "./translation";

import "./home.css";

/**
 * Follows the scroll: which colour sits behind the top bar, and whether the
 * opening is still on screen.
 */
function useScrollPlace() {
  const root = useRef<HTMLElement>(null);
  const [place, setPlace] = useState({ ground: "black", opening: true });

  useEffect(() => {
    const stacked = window.matchMedia(STACKED_QUERY);
    let frame = 0;
    const read = () => {
      frame = 0;
      const blocks =
        root.current?.querySelectorAll<HTMLElement>("[data-ground]");
      if (!blocks) return;
      let ground = "black";
      for (const block of blocks) {
        const box = block.getBoundingClientRect();
        // 36px down is the middle of the top bar.
        if (box.top <= 36 && box.bottom > 36)
          ground = block.dataset.ground ?? ground;
      }
      const stage = root.current?.querySelector<HTMLElement>("[data-stage]");
      const box = stage?.getBoundingClientRect();
      if (
        stage &&
        box &&
        !stacked.matches &&
        box.top <= 36 &&
        box.bottom > 36
      ) {
        const length = box.height / stage.querySelectorAll("section").length;
        ground = stageGround(-box.top / length);
      }
      setPlace((current) => {
        const next = {
          ground,
          // The opening has its own button, so the top bar's waits.
          opening: window.scrollY < window.innerHeight * 0.55,
        };
        return next.ground === current.ground &&
          next.opening === current.opening
          ? current
          : next;
      });
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return { root, ...place };
}

export function HomePage({ qr, className }: { qr: string; className: string }) {
  const { root, ground, opening } = useScrollPlace();
  // The colour a visitor picks paints the last two blocks only: the captures
  // above them were taken in gold.
  const [accent, setAccent] = useState<Accent>(ACCENTS[0]);

  return (
    <main
      className={`home ${className}`}
      ref={root}
      style={{ "--chosen": accent.main } as React.CSSProperties}
    >
      <a className="skip" href="#plain">
        Skip to content
      </a>

      <header className="bar" data-bar={ground}>
        <a className="brand" href="#top">
          <Image src={icon} alt="" width={40} height={40} priority />
          <span>Billion</span>
        </a>
        <AppStoreLink
          placement="bar"
          className={cn("pill pill-solid", opening && "pill-waiting")}
        >
          Get the app
        </AppStoreLink>
      </header>

      <Opening />
      <Translation />
      <Chapters />
      <LawRoad />
      <Alerts />
      <Themes accent={accent} onPick={setAccent} />
      <Closing qr={qr} />
      <Team />

      <footer className="foot" data-ground="black">
        <p>AI writes the explanations. Check them against the original.</p>
        <nav aria-label="Footer">
          <a href="#team">Team</a>
          <Link href="/support">Support</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
        </nav>
        <p className="foot-legal">© 2026 Bryan Hu</p>
      </footer>
    </main>
  );
}
