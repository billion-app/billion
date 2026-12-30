import type {
  Side,
  SourceQuote,
  TrillionGraph,
  TrillionSource,
} from "@acme/validators";
import {
  normalizeQuoteText,
  plainTrillionText,
  quoteAppearsIn,
  readingOrderText,
  splitSentences,
} from "@acme/validators";

import type { GuidePiece } from "./ai";

/**
 * What a gated Trillion graph contributes to a debate: the official ballot
 * arguments under one disputed question, and the captured source passages a
 * person may quote. Pure, so the published graph is the only input.
 */

export interface OfficialArgument {
  nodeId: string;
  side: Side | null;
  /** The ballot text itself, as the graph quotes it. */
  body: string;
  official: { name: string; via: string; url: string };
  /** Billion's steps, conclusion last, when they come with the argument. */
  steps?: readonly string[];
}

/** The ballot arguments weighing on `cruxId`, in the graph's order. */
export function officialArgumentsUnder(
  graph: TrillionGraph,
  cruxId: string,
): OfficialArgument[] {
  const sources = new Map(graph.sources.map((s) => [s.id, s]));
  const nodes = new Map(graph.nodes.map((n) => [n.id, n]));
  const prop = `Prop ${graph.measure.number}`;
  return graph.edges.flatMap((edge) => {
    const node = nodes.get(edge.from);
    if (edge.type !== "weighs" || edge.to !== cruxId || !node?.attribution)
      return [];
    const ballot = node.quotes.filter(
      (q) => sources.get(q.sourceId)?.role === "official-arguments",
    );
    const source = ballot[0] && sources.get(ballot[0].sourceId);
    if (node.kind !== "argument" || !source) return [];
    const side: Side | null =
      edge.stance === "for" ? "yes" : edge.stance === "against" ? "no" : null;
    const against =
      side === "no" ||
      (side === null && /\bagainst\b/i.test(node.attribution.name));
    return [
      {
        nodeId: node.id,
        side,
        body: ballot.map((q) => q.text).join(" "),
        official: {
          name: `${prop} ${against ? "opponents" : "supporters"}`,
          via: "official voter guide",
          url: source.url,
        },
      },
    ];
  });
}

/** One measure's entry in the official guide: the cases its two sides filed. */
export interface GuideCases {
  number: string;
  proArguments?: readonly { text: string; sourceUrl: string }[];
  conArguments?: readonly { text: string; sourceUrl: string }[];
}

/** What one side filed in the guide, cut into the sentences a split regroups. */
export interface FiledCase {
  side: Side;
  sentences: string[];
  url: string;
}

/** The sides that filed an argument. The guide says so in capitals when nobody did. */
export function filedCases(entry: GuideCases): FiledCase[] {
  return (["yes", "no"] as const).flatMap((side) => {
    const filed = (
      side === "yes" ? entry.proArguments : entry.conArguments
    )?.[0];
    const body = filed?.text.trim();
    if (!filed || !body || /^NO ARGUMENT\b/i.test(body)) return [];
    return [{ side, sentences: splitSentences(body), url: filed.sourceUrl }];
  });
}

/**
 * The guide's own case for and against, posted under a question the graph
 * hangs no ballot argument on, so people answer the guide rather than retype
 * it. A side split into claims posts each claim, in the guide's own words,
 * with Billion's steps; a side with no split posts its whole case; a side
 * whose split failed (`[]`) posts nothing until it succeeds, so a whole case
 * never sits beside its own claims.
 */
export function guideArguments(
  entry: GuideCases,
  splits: Partial<Record<Side, readonly GuidePiece[]>> = {},
): OfficialArgument[] {
  const prop = `Prop ${entry.number}`;
  return filedCases(entry).flatMap(({ side, sentences, url }) => {
    const official = {
      name: `${prop} ${side === "yes" ? "supporters" : "opponents"}`,
      via: "official voter guide",
      url,
    };
    const pieces = splits[side];
    if (!pieces)
      return [
        { nodeId: `guide-${side}`, side, body: sentences.join(" "), official },
      ];
    return pieces.map((piece, i) => ({
      nodeId: `guide-${side}-${i + 1}`,
      side,
      body: piece.sentences.map((n) => sentences[n]).join(" "),
      steps: piece.steps,
      official,
    }));
  });
}

export interface SourcePassage {
  sourceId: string;
  text: string;
  label: string;
  url: string;
}

const MAX_PASSAGE = 600;
const MIN_PASSAGE = 40;

export function baseLabel(source: TrillionSource, locator?: string): string {
  const prop = `Prop ${source.number}`;
  switch (source.role) {
    case "legal-text": {
      const section = locator ? /§\s?[\w.()–-]+/.exec(locator)?.[0] : null;
      return section ? `${prop}’s text, ${section}` : `${prop}’s text`;
    }
    case "official-analysis":
      return `${prop}’s official analysis`;
    case "official-arguments":
      return locator ?? `${prop}’s official arguments`;
    case "precedent":
      return locator ? `${source.title}, ${locator}` : (source.title ?? prop);
  }
}

function wordChunks(text: string, max: number): string[] {
  const chunks: string[] = [];
  let rest = text;
  while (rest.length > max) {
    const cut = rest.lastIndexOf(" ", max);
    const at = cut > 0 ? cut : max;
    chunks.push(rest.slice(0, at));
    rest = rest.slice(at).trimStart();
  }
  if (rest) chunks.push(rest);
  return chunks;
}

/** Sentences of a document in reading order, packed into quotable passages. */
function documentPassages(source: TrillionSource): SourcePassage[] {
  const text = readingOrderText(source.snapshot).replace(/\s+/g, " ").trim();
  const sentences = text.split(/(?<=[.!?;:])\s+(?=[A-Z(“"])/);
  const passages: SourcePassage[] = [];
  let section: string | null = null;
  let current = "";
  let currentSection: string | null = null;
  const flush = () => {
    const passage = current.trim();
    if (passage.length >= MIN_PASSAGE) {
      const subsection = /^\(([a-z])\)/.exec(passage)?.[1];
      const locator =
        currentSection && source.role === "legal-text"
          ? `§${currentSection}${subsection ? `(${subsection})` : ""}`
          : undefined;
      passages.push({
        sourceId: source.id,
        text: passage,
        label: baseLabel(source, locator),
        url: source.url,
      });
    }
    current = "";
  };
  for (const sentence of sentences) {
    const heading = /\bSection (\d{4,6}(?:\.\d+)?)\b/.exec(sentence)?.[1];
    if (heading) section = heading;
    if (sentence.length > MAX_PASSAGE) {
      flush();
      currentSection = section;
      for (const chunk of wordChunks(sentence, MAX_PASSAGE)) {
        current = chunk;
        flush();
      }
      continue;
    }
    if (current && current.length + sentence.length + 1 > MAX_PASSAGE) flush();
    if (!current) currentSection = section;
    current = current ? `${current} ${sentence}` : sentence;
    if (current.length >= 240) flush();
  }
  flush();
  return passages;
}

/** The graph's own verified quotes, which carry precise locators. */
function graphQuotes(graph: TrillionGraph): SourcePassage[] {
  const sources = new Map(graph.sources.map((s) => [s.id, s]));
  const seen = new Set<string>();
  return graph.nodes.flatMap((node) =>
    node.quotes.flatMap((quote) => {
      const source = sources.get(quote.sourceId);
      const key = `${quote.sourceId}:${normalizeQuoteText(quote.text)}`;
      if (!source || seen.has(key) || quote.text.length > MAX_PASSAGE)
        return [];
      seen.add(key);
      return [
        {
          sourceId: source.id,
          text: quote.text,
          label: baseLabel(source, quote.locator),
          url: source.url,
        },
      ];
    }),
  );
}

/**
 * Up to `limit` passages a person may quote. With no search words these are
 * the passages the graph already cites; with words, every passage holding all
 * of them, cited ones first, then in document order.
 */
export function sourcePassages(
  graph: TrillionGraph,
  q: string | undefined,
  limit = 20,
): SourcePassage[] {
  const cited = graphQuotes(graph);
  const words = normalizeQuoteText(q ?? "")
    .split(" ")
    .filter((w) => w.length > 1);
  if (!words.length) return cited.slice(0, limit);
  const matches = (p: SourcePassage) => {
    const text = normalizeQuoteText(p.text);
    return words.every((w) => text.includes(w));
  };
  const found = cited.filter(matches);
  for (const source of graph.sources) {
    if (found.length >= limit) break;
    for (const passage of documentPassages(source)) {
      if (found.length >= limit) break;
      if (matches(passage)) found.push(passage);
    }
  }
  return found.slice(0, limit);
}

/**
 * The checked source quote for words a person says come from a captured
 * document, or null when the words are not in it.
 */
export function capturedSourceQuote(
  graph: TrillionGraph,
  sourceId: string,
  text: string,
): SourceQuote | null {
  const source = graph.sources.find((s) => s.id === sourceId);
  if (!source || !quoteAppearsIn(source.snapshot, text)) return null;
  const wanted = normalizeQuoteText(text);
  const located =
    graphQuotes(graph).find(
      (p) => p.sourceId === sourceId && normalizeQuoteText(p.text) === wanted,
    ) ??
    documentPassages(source).find((p) =>
      normalizeQuoteText(p.text).includes(wanted),
    );
  return {
    text,
    label: located?.label ?? baseLabel(source),
    url: source.url,
    check: "checked",
    checkedAt: null,
    via: "pasted",
    snapshotId: null,
    screenshotId: null,
  };
}

/** The disputed question's own words, without the graph's emphasis marks. */
export function cruxQuestion(
  graph: TrillionGraph,
  cruxId: string,
): string | null {
  const node = graph.nodes.find((n) => n.id === cruxId && n.kind === "crux");
  return node ? plainTrillionText(node.title) : null;
}
