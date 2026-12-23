import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";

import type { DebatePage, OfficialSide } from "./debate-copy";
import type { ReaderLanguage } from "~/app/_lib/reader-language";
import { OpenInApp } from "~/app/_components/open-in-app";
import { WaitlistForm } from "~/app/_components/waitlist-form";
import { isAndroidUserAgent } from "~/app/_lib/platform";
import { readerLanguage, readerText } from "~/app/_lib/reader-language";
import {
  appLink,
  challengedArgument,
  debatePage,
  SIDE_COLOR,
  SIDES,
} from "./debate-copy";
import { getSharedDebate } from "./shared-debate";

/**
 * What a shared debate link opens: the question and both
 * sides' official arguments at equal weight, readable with no app and no
 * account. "Open in Billion" and "Read responses" hand over to the app for
 * the rest of the conversation.
 *
 * It is the app's debate screen in the reader look (black, system type, the
 * Yes and No hues and nothing else in colour), not the navy `/b/` brief page:
 * someone who follows the link into the app should recognise where they are.
 */

/** Long enough for an official argument's claim, short enough that both fit on a phone. */
const QUOTE_CHARS = 320;

const INK = "#F3F5F7";
const MUTED = "#8E8E93";
const HAIR = "#2A2A2C";
const TILE = "#1C1C1E";
const ACCENT = "#FFD60A";
const SYSTEM_FONT =
  '-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, "Segoe UI", sans-serif';

const APP_STORE_FALLBACK = "/r?dest=app&p=share_web";

/** Safari tints its bars from these, so the band above the page is black too. */
export const viewport: Viewport = { themeColor: "#000000" };
const BLACK_PAGE = "html,body{background-color:#000}";

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ lang?: string; post?: string }>;
}

export async function generateMetadata({
  params,
  searchParams,
}: PageProps): Promise<Metadata> {
  const { id } = await params;
  const language = readerLanguage((await searchParams).lang);
  const t = (text: string) => readerText(language, text);
  const debate = await getSharedDebate(id);
  if (!debate) return { title: `${t("Not found")} — Billion` };

  const description = t(
    "People disagree. Here is each side, in its own words.",
  );
  const canonical = `/d/${debate.id}${language === "en" ? "" : `?lang=${language}`}`;
  return {
    title: `${debate.question} — Billion`,
    description,
    alternates: { canonical },
    openGraph: {
      type: "article",
      title: debate.question,
      description,
      siteName: "Billion",
      url: canonical,
    },
    twitter: {
      card: "summary_large_image",
      title: debate.question,
      description,
    },
  };
}

export default async function SharedDebatePage({
  params,
  searchParams,
}: PageProps) {
  const { id } = await params;
  const query = await searchParams;
  const language = readerLanguage(query.lang);
  const t = (text: string) => readerText(language, text);
  const debate = await getSharedDebate(id);
  if (!debate) notFound();
  const challenge = challengedArgument(debate, query.post, QUOTE_CHARS);

  const page = debatePage(debate, QUOTE_CHARS);
  const sides = page.sides;
  const isAndroid = isAndroidUserAgent((await headers()).get("user-agent"));

  return (
    <main
      className="min-h-screen"
      style={{ backgroundColor: "#000", color: INK, fontFamily: SYSTEM_FONT }}
    >
      <style>{BLACK_PAGE}</style>
      <div className="mx-auto px-5 pt-5 pb-14" style={{ maxWidth: 600 }}>
        <nav className="mb-6 flex items-center justify-between">
          <Link
            href="/"
            className="text-[19px] font-extrabold tracking-[-0.02em] no-underline"
            style={{ color: ACCENT }}
          >
            Billion
          </Link>
          <LanguageLinks language={language} />
        </nav>

        {page.measure ? (
          <p
            className="mb-[6px] text-[14px] leading-[19px]"
            style={{ color: MUTED }}
          >
            {t("Prop")} {page.measure.number}
            {page.measure.title ? ` · ${page.measure.title}` : ""}
          </p>
        ) : null}
        <h1
          className="[font-family:inherit] font-bold tracking-[-0.02em] text-balance"
          style={{ fontSize: "clamp(1.7rem, 6.6vw, 2.2rem)", lineHeight: 1.16 }}
        >
          {page.question}
        </h1>
        {challenge && !isAndroid ? (
          <section
            className="mt-6 rounded-[16px] p-5"
            style={{ backgroundColor: TILE }}
          >
            <h2 className="[font-family:inherit] text-[20px] font-bold">
              {t("Can you answer this?")}
            </h2>
            <p className="mt-2 text-[14px]" style={{ color: MUTED }}>
              {challenge.name}
            </p>
            <blockquote className="mt-1 text-[17px] leading-[24px]">
              “{challenge.quote}”
            </blockquote>
            <OpenInApp
              href={appLink.argument(challenge.postId)}
              fallback={APP_STORE_FALLBACK}
              className="mt-4 flex w-full items-center justify-center rounded-full py-[13px] text-[17px] font-semibold no-underline"
              style={{ backgroundColor: INK, color: "#000" }}
            >
              {t("Answer in Billion")}
            </OpenInApp>
          </section>
        ) : null}
        <p className="mt-6 text-[16px] leading-[22px]" style={{ color: MUTED }}>
          {t("People disagree. Here is each side, in its own words.")}
        </p>

        {sides ? (
          <ul className="mt-6 flex list-none flex-col p-0">
            {SIDES.map((side, index) => (
              <SideRow
                key={side}
                official={sides[side]}
                people={page.peopleArguments[side]}
                divider={index > 0}
                language={language}
              />
            ))}
          </ul>
        ) : (
          <p className="mt-6 text-[16px] leading-[22px]">
            {t("People argue both sides of this question on Billion.")}
          </p>
        )}

        <Sources page={page} language={language} />

        <div className="mt-10 flex flex-col items-center gap-3">
          {isAndroid ? (
            <AndroidWaitlist language={language} />
          ) : (
            <>
              <OpenInApp
                href={appLink.debate(page.id)}
                fallback={APP_STORE_FALLBACK}
                className="flex w-full items-center justify-center rounded-full py-[15px] text-[17px] font-semibold no-underline transition-opacity duration-200 hover:opacity-90"
                style={{ backgroundColor: INK, color: "#000" }}
              >
                {t("Open in Billion")}
              </OpenInApp>
              <p className="text-center text-[14px]" style={{ color: MUTED }}>
                {t(
                  "Billion explains bills and ballot measures, with both sides.",
                )}
              </p>
            </>
          )}
        </div>
      </div>
    </main>
  );
}

function LanguageLinks({ language }: { language: ReaderLanguage }) {
  return (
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
  );
}

function DocumentGlyph() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 18 18"
      fill="none"
      stroke={INK}
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M4.5 1.75h6l3 3v11.5h-9z" />
      <path d="M10.5 1.75v3h3M7 9h4.5M7 12h4.5" />
    </svg>
  );
}

function SideRow({
  official,
  people,
  divider,
  language,
}: {
  official: OfficialSide;
  people: number;
  divider: boolean;
  language: ReaderLanguage;
}) {
  const t = (text: string) => readerText(language, text);
  const color = SIDE_COLOR[official.side];
  return (
    <li
      className="grid grid-cols-[36px_1fr] gap-x-[14px] py-[18px]"
      style={divider ? { borderTop: `0.5px solid ${HAIR}` } : undefined}
    >
      <span
        className="flex h-9 w-9 items-center justify-center rounded-[9px]"
        style={{ backgroundColor: TILE, border: `1.5px solid ${color}` }}
      >
        <DocumentGlyph />
      </span>
      <div>
        <h2 className="[font-family:inherit] text-[17px] leading-[22px] font-semibold">
          {official.name}
        </h2>
        <p className="text-[14px] font-semibold" style={{ color }}>
          {official.side === "yes" ? t("Argues Yes") : t("Argues No")}
        </p>
        <blockquote className="mt-[6px] text-[17px] leading-[24px]">
          “{official.quote}”
        </blockquote>
        <p
          className="mt-[10px] text-[13px] leading-[18px]"
          style={{ color: MUTED }}
        >
          {people === 0
            ? t("No one else has argued this side yet.")
            : `${people} ${
                people === 1
                  ? t("argument from people on this side")
                  : t("arguments from people on this side")
              }`}
        </p>
        <OpenInApp
          href={appLink.argument(official.postId)}
          fallback={APP_STORE_FALLBACK}
          className="mt-3 inline-flex min-h-[40px] items-center rounded-full px-4 text-[15px] font-semibold no-underline transition-opacity duration-200 hover:opacity-90"
          style={{
            backgroundColor: TILE,
            color: INK,
            border: `1px solid ${HAIR}`,
          }}
        >
          {t("Read responses")}
          {official.responseCount > 0 ? ` (${official.responseCount})` : ""} ›
        </OpenInApp>
      </div>
    </li>
  );
}

function Sources({
  page,
  language,
}: {
  page: DebatePage;
  language: ReaderLanguage;
}) {
  const t = (text: string) => readerText(language, text);
  if (page.sources.length === 0) return null;
  return (
    <p className="mt-2 text-[14px] leading-[20px]" style={{ color: MUTED }}>
      {page.sources.length === 1 ? t("Both quotes:") : t("Quotes:")}{" "}
      {page.sources.map((source, index) => (
        <span key={source.url}>
          {index > 0 ? ` ${t("and")} ` : ""}
          <a
            href={source.url}
            rel="noopener noreferrer nofollow"
            target="_blank"
            className="no-underline"
            style={{ color: INK }}
          >
            {t(source.via)} ›
          </a>
        </span>
      ))}
    </p>
  );
}

function AndroidWaitlist({ language }: { language: ReaderLanguage }) {
  const t = (text: string) => readerText(language, text);
  return (
    <aside
      className="w-full rounded-[16px] p-5"
      style={{ backgroundColor: TILE }}
    >
      <h2 className="mb-[6px] [font-family:inherit] text-[18px] font-bold">
        {t("Billion isn't on Android yet.")}
      </h2>
      <p className="mb-4 text-[14px] leading-[20px]" style={{ color: MUTED }}>
        {t(
          "We're building it. Leave your email and we'll tell you the day it's ready.",
        )}
      </p>
      <WaitlistForm language={language} buttonText={t("Notify me")} />
    </aside>
  );
}
