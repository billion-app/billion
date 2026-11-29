"use client";

import { useEffect, useRef, useState } from "react";

import { STACKED_QUERY, stageGround } from "./stage-geometry";

/**
 * Follows the scroll: which colour sits behind the top bar, and whether the
 * opening is still on screen.
 */
export function useScrollPlace() {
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
