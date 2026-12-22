"use client";

import type { CSSProperties, ReactNode } from "react";

/** How long the app gets to take over before we assume it isn't installed. */
const HANDOFF_MS = 1400;

/**
 * A link into the app that falls back to the App Store.
 *
 * Universal links only open the app from a tap on another site, never from a
 * page already on this one, so the button uses the `billion://` scheme. When
 * the app is installed, iOS switches to it and this page is hidden; when it
 * isn't, nothing happens, and after a moment the reader goes to the App Store
 * instead of being left at a dead tap.
 */
export function OpenInApp({
  href,
  fallback,
  className,
  style,
  children,
}: {
  href: string;
  fallback: string;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      className={className}
      style={style}
      onClick={(event) => {
        event.preventDefault();
        const timer = window.setTimeout(() => {
          if (document.visibilityState === "visible")
            window.location.href = fallback;
        }, HANDOFF_MS);
        const cancel = () => {
          if (document.visibilityState === "hidden") {
            window.clearTimeout(timer);
            document.removeEventListener("visibilitychange", cancel);
          }
        };
        document.addEventListener("visibilitychange", cancel);
        window.location.href = href;
      }}
    >
      {children}
    </a>
  );
}
