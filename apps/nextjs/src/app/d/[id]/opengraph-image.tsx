import { ImageResponse } from "next/og";

import type { DebatePage, Side } from "./debate-copy";
import { brandFonts } from "~/app/_lib/og-fonts";
import { debatePage, SIDE_COLOR, SIDES } from "./debate-copy";
import { getSharedDebate } from "./shared-debate";

export const alt = "Both sides of a question people disagree about, on Billion";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * The card a shared debate link unfurls into (#455 open item: link-preview
 * images). The same idea as the story card: the question neither side wrote,
 * then both official quotes side by side at the same size and weight.
 *
 * Rendered by Satori: flexbox and inline styles only, every container
 * `display: flex`.
 */

const QUOTE_CHARS = 120;
const INK = "#F3F5F7";
const MUTED = "#8E8E93";
const ACCENT = "#FFD60A";
const SERIF = '"IBM Plex Serif", serif';
const SANS = '"Albert Sans", sans-serif';

const SAYS: Record<Side, { badge: string; label: string }> = {
  yes: { badge: "Yes", label: "Supporters say" },
  no: { badge: "No", label: "Opponents say" },
};

function Quote({ page, side }: { page: DebatePage; side: Side }) {
  const official = page.sides?.[side];
  if (!official) return null;
  const color = SIDE_COLOR[side];
  return (
    <div style={{ display: "flex", flex: 1, gap: 18 }}>
      <div
        style={{
          display: "flex",
          width: 54,
          height: 54,
          flexShrink: 0,
          borderRadius: 27,
          border: `3px solid ${color}`,
          alignItems: "center",
          justifyContent: "center",
          color,
          fontFamily: SANS,
          fontWeight: 700,
          fontSize: 19,
        }}
      >
        {SAYS[side].badge}
      </div>
      <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
        <div
          style={{
            display: "flex",
            color,
            fontFamily: SANS,
            fontWeight: 700,
            fontSize: 20,
            marginBottom: 6,
          }}
        >
          {SAYS[side].label}
        </div>
        <div
          style={{
            display: "flex",
            color: INK,
            fontFamily: SANS,
            fontWeight: 700,
            fontSize: 26,
            lineHeight: 1.3,
          }}
        >
          {`“${official.quote}”`}
        </div>
      </div>
    </div>
  );
}

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const debate = await getSharedDebate(id);
  if (!debate) return new Response("Not found", { status: 404 });
  const page = debatePage(debate, QUOTE_CHARS);
  const via =
    page.sources.length === 1
      ? `Both quotes: ${page.sources[0]?.via}`
      : page.sources.length > 1
        ? `Quotes: ${page.sources.map((s) => s.via).join(" and ")}`
        : "Both sides, in their own words";

  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        height: "100%",
        padding: "56px 64px",
        backgroundColor: "#0A0A0A",
        backgroundImage:
          "radial-gradient(circle at 100% 0%, #2A2508 0%, #0A0A0A 60%)",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
        }}
      >
        <div
          style={{
            display: "flex",
            color: ACCENT,
            fontFamily: SANS,
            fontWeight: 800,
            fontSize: 30,
          }}
        >
          Billion
        </div>
        {page.measure ? (
          <div
            style={{
              display: "flex",
              color: MUTED,
              fontFamily: SANS,
              fontSize: 22,
              maxWidth: 760,
            }}
          >
            {`Prop ${page.measure.number}${page.measure.title ? ` · ${page.measure.title}` : ""}`}
          </div>
        ) : null}
      </div>
      <div
        style={{
          display: "flex",
          color: INK,
          fontFamily: SERIF,
          fontWeight: 700,
          fontSize: page.question.length > 70 ? 46 : 54,
          lineHeight: 1.12,
          marginTop: 26,
          letterSpacing: -1,
        }}
      >
        {page.question}
      </div>
      <div style={{ display: "flex", gap: 44, marginTop: 34, flex: 1 }}>
        {page.sides ? (
          SIDES.map((side) => <Quote key={side} page={page} side={side} />)
        ) : (
          <div
            style={{
              display: "flex",
              color: INK,
              fontFamily: SANS,
              fontSize: 28,
            }}
          >
            People argue both sides on Billion. Where do you land?
          </div>
        )}
      </div>
      <div
        style={{
          display: "flex",
          color: MUTED,
          fontFamily: SANS,
          fontSize: 20,
        }}
      >
        {`${via} · billion-news.app`}
      </div>
    </div>,
    { ...size, fonts: await brandFonts() },
  );
}
