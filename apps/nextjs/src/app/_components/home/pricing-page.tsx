"use client";

import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, useTransform } from "motion/react";

import icon from "../../../../public/home/app-icon.png";
import { AppStoreLink, Arrow, useSceneProgress } from "./parts";
import { Compare } from "./pricing/compare";
import { Extras } from "./pricing/extras";
import { Journey } from "./pricing/journey";
import { ASK_URL, Receipt } from "./pricing/receipt";
import { Sources } from "./pricing/sources";
import { Street } from "./pricing/street";
import { WhyNotSearch } from "./pricing/why-not-search";
import { useScrollPlace } from "./use-scroll-place";

import "./home.css";
import "./pricing.css";

/** For everyone else the number is zero, and it fills the screen. */
function Free() {
  const ref = useRef<HTMLElement>(null);
  const p = useSceneProgress(ref, ["start end", "start start"]);
  const scale = useTransform(p, [0.15, 1], [0.35, 1]);

  return (
    <section
      className="free"
      ref={ref}
      data-ground="black"
      aria-labelledby="free-title"
    >
      <h2 id="free-title">Not a business?</h2>
      <motion.p className="zero" style={{ scale }}>
        $0
      </motion.p>
      <p className="free-lead">
        The app is free. Bills, presidential orders, court cases and elections
        in plain English.
      </p>
      <AppStoreLink
        surface="pricing"
        placement="free-plan"
        className="pill pill-solid"
      >
        Download for iPhone <Arrow />
      </AppStoreLink>
    </section>
  );
}

function Promise() {
  const ref = useRef<HTMLElement>(null);
  const p = useSceneProgress(ref, ["start end", "end end"]);
  const rise = useTransform(p, [0.35, 1], ["45%", "0%"]);

  return (
    <section
      className="promise"
      ref={ref}
      data-ground="black"
      aria-labelledby="promise-title"
    >
      <h2 id="promise-title">Money never changes what you read.</h2>
      <ul>
        <li>No ads. Nobody can pay to be shown higher.</li>
        <li>
          We do not sell alerts to candidates, campaigns, election fundraising
          groups (PACs) or registered lobbying groups, which work to sway
          lawmakers.
        </li>
        <li>We do not sell data about what you read or do.</li>
      </ul>
      <motion.div className="promise-capitol" style={{ y: rise }}>
        <Image src="/home/capitol.svg" alt="" width={720} height={720} />
      </motion.div>
    </section>
  );
}

/** What a business gets, told as scenes, with the price on a receipt. */
export function PricingPage({ className }: { className: string }) {
  const { root, ground } = useScrollPlace();

  return (
    <main className={`home pricing ${className}`} ref={root}>
      <a className="skip" href="#price">
        Skip to the price
      </a>

      <header className="bar" data-bar={ground}>
        <Link className="brand" href="/">
          <Image src={icon} alt="" width={40} height={40} priority />
          <span>Billion</span>
        </Link>
        <a className="pill pill-solid" href={ASK_URL}>
          Ask about alerts
        </a>
      </header>

      <Street />
      <Sources />
      <Journey />
      <Extras />
      <WhyNotSearch />
      <Compare />
      <Receipt />
      <Free />
      <Promise />

      <footer className="foot" data-ground="black">
        <p>AI writes the explanations in the app. Check the original.</p>
        <nav aria-label="Footer">
          <Link href="/">Home</Link>
          <Link href="/support">Support</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
        </nav>
      </footer>
    </main>
  );
}
