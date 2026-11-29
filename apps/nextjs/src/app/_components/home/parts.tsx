"use client";

import type { RefObject } from "react";
import { useScroll, useTransform } from "motion/react";
import posthog from "posthog-js";

import { APP_STORE_URL } from "~/app/_lib/app-store";

export function AppStoreLink({
  surface = "home",
  placement,
  className,
  children,
}: {
  surface?: "home" | "pricing";
  placement: string;
  className: string;
  children: React.ReactNode;
}) {
  return (
    <a
      className={className}
      href={APP_STORE_URL}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() =>
        posthog.capture("app_store_clicked", { surface, placement })
      }
    >
      {children}
    </a>
  );
}

/**
 * How far the reader is through a scene, from 0 to 1. The copy through a
 * function matters: handed `scrollYProgress` itself, Motion moves opacity onto
 * a native scroll timeline whose range does not match a pinned scene's.
 */
export function useSceneProgress(
  target: RefObject<HTMLElement | null>,
  offset: ["start start" | "start end", "end end" | "start start"] = [
    "start start",
    "end end",
  ],
) {
  const { scrollYProgress } = useScroll({ target, offset });
  return useTransform(() => scrollYProgress.get());
}

export function Arrow() {
  return (
    <svg viewBox="0 0 20 14" aria-hidden="true" className="arrow">
      <path
        d="M1.5 7.4Q9 6.4 17.5 7M12 1.6Q15 5.4 18.2 7Q14.6 9 12.4 12.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Phone({ children }: { children: React.ReactNode }) {
  return (
    <div className="phone">
      <div className="phone-glass">
        {children}
        <span className="phone-island" aria-hidden="true" />
      </div>
    </div>
  );
}
