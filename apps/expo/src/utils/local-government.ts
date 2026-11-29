import type { VisualKey } from "@acme/validators";
import { matchVisual } from "@acme/validators";

import type { DrawnIconName } from "~/components/ui/icon-glyphs";
import type { AppLanguage } from "~/i18n/language";
/**
 * Jurisdiction-neutral presentation logic for local-government decisions.
 *
 * Everything here is a pure function over API-shaped data so it can be unit
 * tested without React Native. Types come from the real tRPC outputs — do not
 * hand-mock shapes here.
 */
import type { RouterOutputs } from "~/utils/api";
import type { StateJurisdiction } from "~/utils/jurisdiction";
import { appTranslator, translateApp } from "~/i18n/app-strings";
import { formatList, localeTag } from "~/i18n/format";

export type DecisionListPage = RouterOutputs["legistar"]["listDecisions"];
export type DecisionRow = DecisionListPage[number];
export type DecisionDetail = RouterOutputs["legistar"]["getDecision"];
export type DecisionOccurrence = DecisionDetail["occurrences"][number];
export type DecisionVote = DecisionDetail["votes"][number];

export const LOCAL_JURISDICTION_KEYS = ["sanjose", "santaclara"] as const;
export type LocalJurisdictionKey = (typeof LOCAL_JURISDICTION_KEYS)[number];

export const LOCAL_JURISDICTIONS = {
  sanjose: { state: "ca" },
  santaclara: { state: "ca" },
} as const satisfies Record<LocalJurisdictionKey, { state: StateJurisdiction }>;

export function isLocalJurisdictionKey(
  value: string | null | undefined,
): value is LocalJurisdictionKey {
  return LOCAL_JURISDICTION_KEYS.some((key) => key === value);
}

export function localJurisdictionsInState(
  state: StateJurisdiction,
): LocalJurisdictionKey[] {
  return LOCAL_JURISDICTION_KEYS.filter(
    (key) => LOCAL_JURISDICTIONS[key].state === state,
  );
}

export function localJurisdictionText(
  key: LocalJurisdictionKey,
  language: AppLanguage = "en",
): { name: string; body: string; description: string } {
  return {
    name: translateApp(language, `place.${key}.name`),
    body: translateApp(language, `place.${key}.body`),
    description: translateApp(language, `place.${key}.description`),
  };
}

const SAN_JOSE_ADDRESS = new RegExp(
  String.raw`(?:^|[,，]\s*)(?:city of )?(?:san jos[eé]|圣何塞|圣荷西|聖荷西)` +
    String.raw`(?:(?:[,，]\s*|\s+)(?:ca|california|加利福尼亚州|加利福尼亞州|加州)` +
    String.raw`(?:[,，\s]+\d{5}(?:-\d{4})?)?)?` +
    String.raw`(?:[,，]\s*(?:usa?|united states|ee\. uu\.|estados unidos|美国|美國))?$`,
  "i",
);

const SANTA_CLARA_ADDRESS = new RegExp(
  String.raw`(?:^|[,，]\s*)(?:city of )?(?:santa clara|圣克拉拉|聖克拉拉)` +
    String.raw`(?:[,，]\s*|\s+)(?:ca|california|加利福尼亚州|加利福尼亞州|加州)` +
    String.raw`(?:[,，\s]+\d{5}(?:-\d{4})?)?` +
    String.raw`(?:[,，]\s*(?:usa?|united states|ee\. uu\.|estados unidos|美国|美國))?$`,
  "i",
);

export function detectJurisdictionKey(
  address: string | null | undefined,
): LocalJurisdictionKey | null {
  if (!address) return null;
  const normalized = address.normalize("NFC").trim();
  if (SAN_JOSE_ADDRESS.test(normalized)) return "sanjose";
  if (SANTA_CLARA_ADDRESS.test(normalized)) return "santaclara";
  return null;
}

// ---------------------------------------------------------------------------
// Topics
// ---------------------------------------------------------------------------

const TOPIC_LABELS = {
  "housing-land-use": "Housing & land use",
  transportation: "Transportation",
  "public-safety": "Public safety",
  "budget-finance": "Budget, fees & contracts",
  "environment-utilities": "Environment & utilities",
  "community-services": "Neighborhood services",
  "ethics-government": "Ethics & open government",
  other: "Other",
} as const;

export type DecisionTopicKey = keyof typeof TOPIC_LABELS;

function isTopicKey(
  topic: string | null | undefined,
): topic is DecisionTopicKey {
  return topic != null && topic in TOPIC_LABELS;
}

/**
 * The drawing for each topic. "match" reads the title's words instead, for
 * topics too broad to name one picture. A new topic is a build error until it
 * has an entry.
 */
export const TOPIC_VISUAL: Record<DecisionTopicKey, VisualKey | "match"> = {
  "housing-land-use": "housing",
  transportation: "transport",
  "public-safety": "safety",
  "budget-finance": "money",
  "environment-utilities": "match",
  "community-services": "families",
  "ethics-government": "voting",
  other: "match",
};

/** The picture for a decision. Never null: a plain town stands in. */
export function decisionSubject(
  topic: string | null | undefined,
  title: string,
): VisualKey {
  const rule = isTopicKey(topic) ? TOPIC_VISUAL[topic] : "match";
  return rule !== "match" ? rule : (matchVisual(title) ?? "town");
}

/** Plain-language topic label; unknown keys pass through de-jargonized. */
export function topicLabel(
  topic: string | null | undefined,
  language: AppLanguage = "en",
): string | null {
  const t = appTranslator(language);
  if (!topic) return null;
  return topic in TOPIC_LABELS
    ? t(TOPIC_LABELS[topic as keyof typeof TOPIC_LABELS])
    : titleCase(topic);
}

export function topicLabelOrFallback(
  topic: string,
  language: AppLanguage = "en",
): string {
  const t = appTranslator(language);
  return topic in TOPIC_LABELS
    ? t(TOPIC_LABELS[topic as keyof typeof TOPIC_LABELS])
    : titleCase(topic);
}

function titleCase(slug: string): string {
  return slug
    .split(/[-_]/)
    .filter(Boolean)
    .map((word) => word[0]?.toUpperCase() + word.slice(1))
    .join(" ");
}

// ---------------------------------------------------------------------------
// Geographic scope
// ---------------------------------------------------------------------------

export interface ScopeInfo {
  kind: "citywide" | "district" | "place" | "unknown";
  /** Short badge label, or null when unknown. */
  label: string | null;
  /** Fuller sentence for detail screens. */
  sentence: string | null;
}

/** Normalize a row/detail's scope fields into display info. */
export function scopeInfo(
  scopeKind: string,
  districtNumbers: readonly number[] | null,
  geographicText: string | null | undefined,
  language: AppLanguage = "en",
): ScopeInfo {
  const t = appTranslator(language);
  switch (scopeKind) {
    case "citywide":
      return {
        kind: "citywide",
        label: t("Citywide"),
        sentence: t("Affects the whole city."),
      };
    case "district": {
      const districts = (districtNumbers ?? []).map((n) =>
        t("District {value1}", { value1: n }),
      );
      const label = districts.length
        ? districts.join(" · ")
        : t("Council district");
      return {
        kind: "district",
        label,
        sentence: t("Affects {value1}.", {
          value1: formatList(language, districts),
        }),
      };
    }
    case "place": {
      const place = geographicText?.trim() ?? null;
      return {
        kind: "place",
        label: place ? truncate(place, 28) : t("Specific location"),
        sentence: place
          ? t("Affects the area around {value1}.", { value1: place })
          : null,
      };
    }
    default:
      return { kind: "unknown", label: null, sentence: null };
  }
}

// ---------------------------------------------------------------------------
// Lifecycle status
// ---------------------------------------------------------------------------

export type DecisionLifecycle =
  | "upcoming"
  | "awaiting_outcome"
  | "approved"
  | "rejected"
  | "deferred"
  | "withdrawn"
  | "cancelled"
  | "informational"
  | "decided_other"
  | "unknown";

interface LifecycleInput {
  status?: string | null;
  type?: string | null;
  outcome?: string | null;
  passed?: string | null;
  meetingCancelled?: boolean;
  meetingStartsAt?: Date | string | null;
}

const APPROVED_PATTERN =
  /adopt(?:ed)?|approv(?:ed|al)|pass(?:ed)?|confirm(?:ed)?|enact(?:ed)?|carried|authorized|accepted|granted/i;
const REJECTED_PATTERN =
  /\b(?:denied|rejected?|failed|denied to pass|not approved|did not pass|deny)\b|fail(?:ed)? to pass/i;
const DEFERRED_PATTERN =
  /continu(?:ed|e)|deferr?ed|tabled|held over|postponed/i;
const WITHDRAWN_PATTERN = /withdrawn|pulled|removed from agenda/i;
const INFORMATIONAL_PATTERN =
  /informational|report only|receive and file|presentation|briefing|update only/i;

/** Classify one decision row into a lifecycle state for presentation. */
export function classifyDecision(
  input: LifecycleInput,
  now: Date = new Date(),
): DecisionLifecycle {
  const outcome = input.outcome ?? "";
  const passed = input.passed ?? "";
  const combined = `${input.status ?? ""} ${outcome} ${passed}`;

  if (WITHDRAWN_PATTERN.test(combined)) return "withdrawn";
  if (input.meetingCancelled && !APPROVED_PATTERN.test(combined))
    return "cancelled";
  if (
    DEFERRED_PATTERN.test(outcome) ||
    DEFERRED_PATTERN.test(input.status ?? "")
  )
    return "deferred";
  if (
    INFORMATIONAL_PATTERN.test(outcome) ||
    INFORMATIONAL_PATTERN.test(input.type ?? "")
  )
    return "informational";

  const hasOutcome = Boolean(outcome.trim());
  if (!hasOutcome && APPROVED_PATTERN.test(input.status ?? "")) {
    // Matter-level status like "Adopted" with no recorded item action still
    // counts as decided — the source says so even if the item row lags.
    return "approved";
  }
  if (hasOutcome || passed.trim()) {
    if (REJECTED_PATTERN.test(combined)) return "rejected";
    if (DEFERRED_PATTERN.test(combined)) return "deferred";
    if (INFORMATIONAL_PATTERN.test(outcome)) return "informational";
    if (APPROVED_PATTERN.test(combined) || /^pass/i.test(passed.trim()))
      return "approved";
    // An action exists that matches neither approve nor reject language —
    // report what the source said instead of guessing a side.
    return "decided_other";
  }

  const startsAt = parseDate(input.meetingStartsAt);
  if (startsAt && startsAt.getTime() >= now.getTime()) return "upcoming";
  return "awaiting_outcome";
}

/** Plain-language status label. Never implies a vote happened when it didn't. */
export function lifecycleLabel(
  lifecycle: DecisionLifecycle,
  language: AppLanguage = "en",
): string {
  const t = appTranslator(language);
  switch (lifecycle) {
    case "upcoming":
      return t("Scheduled for a public meeting");
    case "awaiting_outcome":
      return t("Heard — outcome not yet published");
    case "approved":
      return t("Approved");
    case "rejected":
      return t("Not approved");
    case "deferred":
      return t("Deferred to a later meeting");
    case "withdrawn":
      return t("Withdrawn");
    case "cancelled":
      return t("Meeting cancelled");
    case "informational":
      return t("Informational — no vote expected");
    case "decided_other":
      return t("Action taken");
    default:
      return t("Status unclear in official records");
  }
}

/** Screen-reader-friendly full status sentence. */
export function lifecycleAccessibilityLabel(
  lifecycle: DecisionLifecycle,
  language: AppLanguage = "en",
): string {
  const t = appTranslator(language);
  return t("Status: {value1}", { value1: lifecycleLabel(lifecycle, language) });
}

/** How a lifecycle reads at a glance. Tone is a meaning, never a colour. */
export type MarkTone = "ahead" | "open" | "settled" | "stopped" | "quiet";

/** One owner of lifecycle to glyph and tone. A new state fails the build until it has one. */
export const LIFECYCLE_MARK: Record<
  DecisionLifecycle,
  { icon: DrawnIconName; tone: MarkTone }
> = {
  upcoming: { icon: "calendar", tone: "ahead" },
  awaiting_outcome: { icon: "clock", tone: "open" },
  approved: { icon: "check", tone: "settled" },
  rejected: { icon: "close", tone: "stopped" },
  deferred: { icon: "undo", tone: "open" },
  withdrawn: { icon: "block", tone: "quiet" },
  cancelled: { icon: "block", tone: "stopped" },
  informational: { icon: "info", tone: "quiet" },
  decided_other: { icon: "check", tone: "quiet" },
  unknown: { icon: "help", tone: "quiet" },
};

export interface LifecycleMarkData {
  lifecycle: DecisionLifecycle;
  icon: DrawnIconName;
  tone: MarkTone;
  /** The localized lifecycle label. */
  words: string;
  /** "In 2 days" or "Yesterday", only while the outcome is still ahead. */
  when?: string;
}

/** Everything a screen draws about a decision except its official title. */
export interface DecisionFace {
  mark: LifecycleMarkData;
  /** Localized topic label. */
  topic: string | null;
  subject: VisualKey;
  /** "City Council · Tue, Dec 1 · File 26-1231 · Item 2.7" */
  where: string;
  accessibilityLabel: string;
}

interface FaceSource {
  title: string;
  topic: string | null;
  lifecycle: LifecycleInput;
  body: string | null | undefined;
  startsAt: Date | string | null | undefined;
  fileNumber: string | null | undefined;
  agendaNumber: string | null | undefined;
}

function faceOf(
  source: FaceSource,
  language: AppLanguage,
  now: Date,
): DecisionFace {
  const t = appTranslator(language);
  const lifecycle = classifyDecision(source.lifecycle, now);
  const words = lifecycleLabel(lifecycle, language);
  const when =
    lifecycle === "upcoming" || lifecycle === "awaiting_outcome"
      ? (relativeDay(source.startsAt ?? null, now, language) ?? undefined)
      : undefined;
  const date = parseDate(source.startsAt)
    ? formatMeetingDate(source.startsAt, language)
    : t("local.dateTbd");
  const where = [
    source.body?.trim(),
    date,
    source.fileNumber
      ? t("local.whereFile", { file: source.fileNumber })
      : null,
    source.agendaNumber
      ? t("local.agendaItem", { item: source.agendaNumber })
      : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return {
    mark: { lifecycle, ...LIFECYCLE_MARK[lifecycle], words, when },
    topic: topicLabel(source.topic, language),
    subject: decisionSubject(source.topic, source.title),
    where,
    accessibilityLabel: [
      source.title,
      [words, when].filter(Boolean).join(" · "),
      where,
    ].join(". "),
  };
}

/** List, Home and Saved: the lifecycle comes from the row's own meeting. */
export function rowFace(
  row: DecisionRow,
  language: AppLanguage,
  now: Date = new Date(),
): DecisionFace {
  return faceOf(
    {
      title: row.title,
      topic: row.topic,
      lifecycle: {
        status: row.status,
        type: row.type,
        outcome: row.outcome,
        passed: row.passed,
        meetingCancelled: row.meetingCancelled,
        meetingStartsAt: row.meetingStartsAt,
      },
      body: row.body,
      startsAt: row.meetingStartsAt,
      fileNumber: row.fileNumber,
      agendaNumber: row.agendaNumber,
    },
    language,
    now,
  );
}

/** Detail: the lifecycle comes from the matter's latest meeting. */
export function detailFace(
  detail: DecisionDetail,
  language: AppLanguage,
  now: Date = new Date(),
): DecisionFace {
  const latest = latestOccurrence(detail.occurrences);
  return faceOf(
    {
      title: detail.title,
      topic: detail.topic,
      lifecycle: {
        status: detail.status,
        type: detail.type,
        outcome: latest?.action ?? null,
        passed: latest?.passed ?? null,
        meetingCancelled: latest?.cancelled ?? false,
        meetingStartsAt: latest?.startsAt ?? null,
      },
      body: latest?.body,
      startsAt: latest?.startsAt,
      fileNumber: detail.fileNumber,
      agendaNumber: latest?.agendaNumber,
    },
    language,
    now,
  );
}

/**
 * Visual treatment per lifecycle. Icon + shape + color so states stay
 * distinguishable without relying on hue alone.
 */
export function lifecycleVisual(lifecycle: DecisionLifecycle): {
  icon:
    | "calendar"
    | "clock"
    | "check"
    | "close"
    | "undo"
    | "info"
    | "block"
    | "help";
  tint: "accent" | "success" | "warning" | "danger" | "muted";
} {
  switch (lifecycle) {
    case "upcoming":
      return { icon: "calendar", tint: "accent" };
    case "awaiting_outcome":
      return { icon: "clock", tint: "warning" };
    case "approved":
      return { icon: "check", tint: "success" };
    case "rejected":
      return { icon: "close", tint: "danger" };
    case "deferred":
      return { icon: "undo", tint: "warning" };
    case "withdrawn":
      return { icon: "block", tint: "muted" };
    case "cancelled":
      return { icon: "block", tint: "danger" };
    case "informational":
      return { icon: "info", tint: "muted" };
    case "decided_other":
      return { icon: "check", tint: "muted" };
    default:
      return { icon: "help", tint: "muted" };
  }
}

// ---------------------------------------------------------------------------
// Timeline
// ---------------------------------------------------------------------------

/** Occurrences ordered chronologically; undated rows keep stable position last. */
export function sortTimeline<T extends { startsAt?: Date | string | null }>(
  occurrences: readonly T[],
): T[] {
  return [...occurrences].sort((a, b) => {
    const ta = parseDate(a.startsAt)?.getTime();
    const tb = parseDate(b.startsAt)?.getTime();
    if (ta === undefined && tb === undefined) return 0;
    if (ta === undefined) return 1;
    if (tb === undefined) return -1;
    return ta - tb;
  });
}

export interface OccurrenceSummary {
  body: string;
  date: Date | null;
  agendaNumber: string | null;
  action: string | null;
  tally: string | null;
  cancelled: boolean;
}

/** Compact chronological summary used for card subtitles. */
export function timelineSummary(
  occurrences: readonly DecisionOccurrence[],
): OccurrenceSummary[] {
  return sortTimeline(occurrences).map((occurrence) => ({
    body: occurrence.body,
    date: parseDate(occurrence.startsAt),
    agendaNumber: occurrence.agendaNumber,
    action: occurrence.action,
    tally: occurrence.tally,
    cancelled: occurrence.cancelled,
  }));
}

// ---------------------------------------------------------------------------
// Votes
// ---------------------------------------------------------------------------

/** Group flat vote rows under their meeting-item occurrence id. */
export function groupVotesByOccurrence(
  votes: readonly DecisionVote[],
): Map<string, DecisionVote[]> {
  const grouped = new Map<string, DecisionVote[]>();
  for (const vote of votes) {
    const bucket = grouped.get(vote.meetingItemId);
    if (bucket) bucket.push(vote);
    else grouped.set(vote.meetingItemId, [vote]);
  }
  return grouped;
}

/** Canonical short label for a recorded vote value. */
export function voteValueLabel(
  value: string,
  language: AppLanguage = "en",
): string {
  const t = appTranslator(language);
  const normalized = value.trim().toLowerCase();
  if (normalized.startsWith("y")) return t("Yes");
  if (normalized.startsWith("n")) return t("No");
  if (normalized.includes("abstain")) return t("Abstained");
  if (normalized.includes("absent")) return t("Absent");
  if (normalized.includes("recus")) return t("Recused");
  if (normalized.includes("excused")) return t("Excused");
  return value.trim();
}

export function voteValueTone(value: string): "for" | "against" | "neutral" {
  const label = voteValueLabel(value);
  if (label === "Yes") return "for";
  if (label === "No") return "against";
  return "neutral";
}

/**
 * Honest copy for the votes section of an occurrence. A missing vote row
 * means the publication hasn't happened — never that nobody voted.
 */
export function voteAvailability(
  occurrence: Pick<DecisionOccurrence, "action" | "tally">,
  hasRecordedVotes: boolean,
  language: AppLanguage = "en",
): {
  visible: boolean;
  headline: string;
  detail: string | null;
} {
  const t = appTranslator(language);
  if (hasRecordedVotes) {
    return {
      visible: true,
      headline: t("How officials voted"),
      detail: null,
    };
  }
  if (occurrence.tally?.trim()) {
    return {
      visible: false,
      headline: t("Individual votes have not been published"),
      detail: t(
        "The meeting record shows a {value1} result, but named votes aren’t available yet.",
        { value1: occurrence.tally.trim() },
      ),
    };
  }
  if (occurrence.action?.trim()) {
    return {
      visible: false,
      headline: t("Individual votes have not been published"),
      detail: t(
        "The outcome above comes from the official record; named votes weren’t published with this item.",
      ),
    };
  }
  return {
    visible: false,
    headline: t("No vote recorded yet"),
    detail: t(
      "If this item was voted on, individual results will appear after the body publishes them.",
    ),
  };
}

/**
 * First non-cancelled occurrence at or after `now` (defaults to the current
 * time). Kept here so components stay free of impure render-time calls.
 */
export function nextUpcomingOccurrence(
  occurrences: readonly DecisionOccurrence[],
  now: Date = new Date(),
): DecisionOccurrence | null {
  const time = now.getTime();
  const ordered = sortTimeline(occurrences);
  return (
    ordered.find(
      (o) => !o.cancelled && (parseDate(o.startsAt)?.getTime() ?? -1) >= time,
    ) ?? null
  );
}

/** Chronologically last occurrence (the most recent state of the matter). */
export function latestOccurrence(
  occurrences: readonly DecisionOccurrence[],
): DecisionOccurrence | null {
  return sortTimeline(occurrences).at(-1) ?? null;
}

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

export function parseDate(
  value: Date | string | null | undefined,
): Date | null {
  if (value == null) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatMeetingDate(
  date: Date | string | null | undefined,
  language: AppLanguage = "en",
): string {
  const t = appTranslator(language);
  const parsed = parseDate(date);
  if (!parsed) return t("Date not published");
  return parsed.toLocaleDateString(localeTag(language), {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

export function formatMeetingDateTime(
  date: Date | string | null,
  language: AppLanguage = "en",
): string {
  const t = appTranslator(language);
  const parsed = parseDate(date);
  if (!parsed) return t("Time not published");
  const day = parsed.toLocaleDateString(localeTag(language), {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const time = parsed.toLocaleTimeString(localeTag(language), {
    hour: "numeric",
    minute: "2-digit",
  });
  return `${day} · ${time}`;
}

export function relativeDay(
  date: Date | string | null,
  now = new Date(),
  language: AppLanguage = "en",
): string | null {
  const t = appTranslator(language);
  const parsed = parseDate(date);
  if (!parsed) return null;
  const days = Math.round(
    (startOfDay(parsed).getTime() - startOfDay(now).getTime()) / 86_400_000,
  );
  if (days === 0) return t("Today");
  if (days === 1) return t("Tomorrow");
  if (days === -1) return t("Yesterday");
  if (days > 1 && days <= 13) return t("In {value1} days", { value1: days });
  if (days < -1 && days >= -13)
    return t("{value1} days ago", { value1: Math.abs(days) });
  return null;
}

function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

// ---------------------------------------------------------------------------
// Documents
// ---------------------------------------------------------------------------

const DOCUMENT_LABELS = {
  staff_report: "Staff report",
  ordinance: "Ordinance",
  resolution: "Resolution",
  fiscal: "Fiscal document",
  presentation: "Presentation",
  minutes_order: "Minutes order",
  reference: "Official reference",
  other: "Document",
} as const;

export function documentCategoryLabel(
  category: string,
  language: AppLanguage = "en",
): string {
  const t = appTranslator(language);
  return category in DOCUMENT_LABELS
    ? t(DOCUMENT_LABELS[category as keyof typeof DOCUMENT_LABELS])
    : titleCase(category);
}

// ---------------------------------------------------------------------------
// Misc
// ---------------------------------------------------------------------------

export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

export function selectHomeDecisions<
  T extends Pick<DecisionRow, "id" | "meetingStartsAt" | "bodyRelevanceTier">,
>(rows: readonly T[], savedIds: ReadonlySet<string>, max = 3): T[] {
  const chronological = [...rows].sort(
    (a, b) =>
      (parseDate(a.meetingStartsAt)?.getTime() ?? Infinity) -
        (parseDate(b.meetingStartsAt)?.getTime() ?? Infinity) ||
      a.id.localeCompare(b.id),
  );
  const unique = new Map<string, T>();
  for (const row of chronological)
    if (!unique.has(row.id)) unique.set(row.id, row);
  return [...unique.values()]
    .sort(
      (a, b) =>
        Number(savedIds.has(b.id)) - Number(savedIds.has(a.id)) ||
        Number(a.bodyRelevanceTier > 2) - Number(b.bodyRelevanceTier > 2),
    )
    .slice(0, max);
}
