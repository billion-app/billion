import type { Viewport } from "next";
import { Inter_Tight } from "next/font/google";
import Image from "next/image";
import Link from "next/link";

import { APP_STORE_URL } from "../_lib/app-store";
import icon from "../../../public/home/app-icon.png";

/** Apple devices set the page in San Francisco; others get this, as on the home page. */
const sans = Inter_Tight({ subsets: ["latin"], variable: "--font-home" });

export const viewport: Viewport = { themeColor: "#000000" };

/** The rankings wear the home page's look: black ground, white ink, gold accent. */
export default function RankingsLayout(props: { children: React.ReactNode }) {
  return (
    <div
      className={`${sans.variable} min-h-screen bg-black text-white antialiased [&_:is(h1,h2,h3)]:[font-family:inherit]`}
      style={{
        fontFamily:
          '-apple-system, BlinkMacSystemFont, "SF Pro Display", var(--font-home), "Helvetica Neue", Arial, sans-serif',
      }}
    >
      <header className="sticky top-0 z-30 bg-black/85 backdrop-blur-md">
        <div className="mx-auto flex h-[72px] max-w-[1240px] items-center gap-6 px-5 md:px-10">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-[10px] text-[23px] font-extrabold tracking-[-0.03em] text-white no-underline"
          >
            <Image
              src={icon}
              alt=""
              width={36}
              height={36}
              className="rounded-[10px]"
            />
            Billion
          </Link>
          <nav
            className="hidden items-center gap-5 text-[15px] font-semibold sm:flex"
            aria-label="Site"
          >
            <Link
              href="/browse"
              className="text-[#a1a1a1] no-underline hover:text-white"
            >
              Browse
            </Link>
            <Link
              href="/rankings"
              className="text-[#a1a1a1] no-underline hover:text-white"
            >
              Rankings
            </Link>
          </nav>
          <div className="flex-1" />
          <a
            href={APP_STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 shrink-0 items-center rounded-full bg-[#ffd60a] px-5 text-[16px] font-bold tracking-[-0.01em] whitespace-nowrap text-black no-underline transition-transform hover:-translate-y-0.5"
          >
            Get the app
          </a>
        </div>
      </header>
      {props.children}
    </div>
  );
}
