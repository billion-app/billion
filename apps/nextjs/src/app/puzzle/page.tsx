import type { Metadata } from "next";
import Link from "next/link";

import { createCaller } from "@acme/api";
import { db } from "@acme/db/client";

import { readerLanguage, readerText } from "~/app/_lib/reader-language";
import { auth } from "~/auth/server";
import { PuzzleGame } from "./puzzle-game";

/**
 * The daily missing-step puzzle, playable in any browser with no account
 * (#455 SH5). A shared puzzle card links here. The page renders today's
 * puzzle on the server; the board is a client island that asks the server to
 * grade each try, so the answer is never in the page.
 */

const caller = createCaller({ authApi: auth.api, session: null, db });

const INK = "#F3F5F7";
const MUTED = "#8E8E93";
const ACCENT = "#FFD60A";
const SYSTEM_FONT =
  '-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, "Segoe UI", sans-serif';

interface PageProps {
  searchParams: Promise<{ lang?: string }>;
}

export async function generateMetadata({
  searchParams,
}: PageProps): Promise<Metadata> {
  const language = readerLanguage((await searchParams).lang);
  const t = (text: string) => readerText(language, text);
  const title = `${t("The missing step")} — Billion`;
  const description = t(
    "An argument is missing a step. Pick the step that makes the last line follow.",
  );
  return {
    title,
    description,
    alternates: { canonical: "/puzzle" },
    openGraph: { title, description, siteName: "Billion", url: "/puzzle" },
  };
}

export default async function PuzzlePage({ searchParams }: PageProps) {
  const language = readerLanguage((await searchParams).lang);
  const puzzle = await caller.puzzle.today({ language });

  return (
    <main
      className="min-h-screen"
      style={{ backgroundColor: "#000", color: INK, fontFamily: SYSTEM_FONT }}
    >
      <div className="mx-auto px-5 pt-5 pb-14" style={{ maxWidth: 560 }}>
        <nav className="mb-6 flex items-center justify-between">
          <Link
            href="/"
            className="text-[19px] font-extrabold tracking-[-0.02em] no-underline"
            style={{ color: ACCENT }}
          >
            Billion
          </Link>
          <div className="flex gap-3 text-[14px]">
            {(["en", "es", "zh"] as const).map((lang) => (
              <Link
                key={lang}
                href={`?lang=${lang}`}
                aria-current={language === lang ? "page" : undefined}
                className="no-underline"
                style={{ color: language === lang ? INK : MUTED }}
              >
                {lang === "zh" ? "中文" : lang === "es" ? "Español" : "English"}
              </Link>
            ))}
          </div>
        </nav>
        <PuzzleGame puzzle={puzzle} language={language} />
      </div>
    </main>
  );
}
