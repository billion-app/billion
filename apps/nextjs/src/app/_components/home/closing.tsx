"use client";

import { useRef } from "react";
import Image from "next/image";
import { motion, useTransform } from "motion/react";

import { WaitlistForm } from "../waitlist-form";
import { AppStoreLink, Arrow, useSceneProgress } from "./parts";

/** The last block: the name very large, and the Capitol rising under it. */
export function Closing({ qr }: { qr: string }) {
  const ref = useRef<HTMLElement>(null);
  const p = useSceneProgress(ref, ["start end", "end end"]);
  const rise = useTransform(p, [0.35, 1], ["45%", "0%"]);

  return (
    <section
      className="closing"
      id="get"
      ref={ref}
      data-ground="theme"
      aria-labelledby="get-title"
    >
      <h2 id="get-title">Get Billion.</h2>
      <div className="closing-store">
        <AppStoreLink placement="closing" className="pill pill-solid">
          Download for iPhone <Arrow />
        </AppStoreLink>
        <div className="closing-qr">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={qr}
            alt="QR code that opens Billion in the App Store"
            width={112}
            height={112}
          />
          <p>Or point your iPhone camera here.</p>
        </div>
      </div>
      <p className="languages">
        In English, <span lang="es">Español</span> and{" "}
        <span lang="zh-Hans">中文</span>.
      </p>
      <div className="closing-mail">
        <p>Not on iPhone? Get news from us by email.</p>
        <WaitlistForm formLocation="home" />
      </div>
      <motion.div className="closing-capitol" style={{ y: rise }}>
        <Image src="/home/capitol.svg" alt="" width={720} height={720} />
      </motion.div>
    </section>
  );
}
