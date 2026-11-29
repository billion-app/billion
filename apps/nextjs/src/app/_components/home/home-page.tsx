"use client";

import { useState } from "react";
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
import { Team } from "./team";
import { Themes } from "./themes";
import { Translation } from "./translation";
import { useScrollPlace } from "./use-scroll-place";

import "./home.css";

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
        <div className="bar-end">
          <AppStoreLink
            placement="bar"
            className={cn("pill pill-solid", opening && "pill-waiting")}
          >
            Get the app
          </AppStoreLink>
          <Link className="bar-link" href="/pricing">
            Pricing
          </Link>
        </div>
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
          <Link href="/pricing">Pricing</Link>
          <Link href="/support">Support</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
        </nav>
        <p className="foot-legal">© 2026 Bryan Hu</p>
      </footer>
    </main>
  );
}
