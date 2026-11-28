"use dom";

/**
 * One theme's object under studio light on pure black. It turns by itself and
 * follows a finger. This is an Expo DOM component: it draws with the web view's
 * WebGL, so it needs no extra native code.
 */
import type { DOMProps } from "expo/dom";
import { useEffect, useRef } from "react";

import type { AccentId } from "~/design/accent";
import { mountThemeStage } from "./stage-engine";

export default function ThemeStage({
  id,
  still,
}: {
  id: AccentId;
  /** Reduce Motion: it turns only when touched. */
  still: boolean;
  dom?: DOMProps;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvas.current) return;
    return mountThemeStage(canvas.current, id, still);
  }, [id, still]);

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "#000",
        touchAction: "none",
        userSelect: "none",
        WebkitUserSelect: "none",
      }}
    >
      <style>{"html,body{margin:0;background:#000;overflow:hidden}"}</style>
      <canvas
        ref={canvas}
        style={{ width: "100%", height: "100%", display: "block" }}
      />
    </div>
  );
}
