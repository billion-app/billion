/**
 * One claim, set like a post: face and thread line on the left; name, words and
 * a quiet row of worded moves on the right. Anything that has nothing to say yet is
 * left out, so most claims are three lines. There are no likes and no count of
 * supporters anywhere on it.
 */
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import Reanimated, { LinearTransition } from "react-native-reanimated";

import type {
  DebateReplyKind,
  DebateTurnButton,
} from "@acme/validators/debate";

import type {
  DebateClaim,
  DebateLink,
  DebateRecord,
  DebateTurn,
} from "~/hooks/useDebate";
import type { AppTranslate } from "~/i18n/app-strings";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { sf } from "~/styles";
import { ageOf } from "~/utils/debate-map";
import { Attachment } from "./Attachment";
import { CitationPill } from "./CitationPill";
import { D, Face, Glyph } from "./parts";
import { KindLabel, OnQuote, TurnButtons } from "./Turns";

export function claimName(claim: DebateClaim, t: AppTranslate): string {
  if (claim.byBillion) return t("debate.billion");
  // An official argument is named by its side, never as a person.
  if (claim.official) return t(`debate.official.${claim.official.side}`);
  return claim.author?.name ?? t("debate.status.removed");
}

/** The one or two things most worth knowing about a writer, in words. */
export function shortRecord(record: DebateRecord, t: AppTranslate): string {
  const parts: string[] = [];
  if (record.challenged)
    parts.push(
      t("debate.short.answered", {
        answered: record.answered,
        total: record.challenged,
      }),
    );
  if (record.checkedQuotes)
    parts.push(t("debate.short.quotes", { count: record.checkedQuotes }));
  if (record.positions >= 5 && record.openClashes === 0)
    parts.push(t("debate.short.consistent"));
  return parts.slice(0, 2).join(" · ") || t("debate.short.new");
}

/**
 * The one line a conceded post carries, wherever it shows: who conceded, and
 * to which reply.
 */
export function concededLine(
  claim: DebateClaim,
  links: readonly DebateLink[],
  t: AppTranslate,
): string {
  const who = claim.mine ? "you" : "they";
  const relation = links.find(
    (link) => link.fromId === claim.withdrawnForId && link.toId === claim.id,
  )?.relation;
  if (!claim.gaveUpFor || !relation) return t(`debate.conceded.${who}`);
  return t(
    `debate.conceded.${who}.${relation === "condition" ? "condition" : "challenge"}`,
    { name: claim.gaveUpFor },
  );
}

/** Where a claim stands, in words. */
export function standingText(
  claim: DebateClaim,
  links: readonly DebateLink[],
  t: AppTranslate,
): string {
  if (claim.status === "given_up") return concededLine(claim, links, t);
  if (claim.commonGround && claim.status !== "unanswered")
    return t("debate.commonGround");
  return t(`debate.status.${claim.status}`);
}

/**
 * Every reply under a post at any depth, requests for proof included. The one
 * count a post shows, wherever it shows.
 */
export function responsesUnder(claim: DebateClaim): number {
  return claim.repliesUnder + claim.proofAskers.length;
}

/** Someone who replied under a post, for the small faces on its thread line. */
export interface Replier {
  key: string;
  name: string | null;
  mascot?: DebateClaim["changedMinds"][number]["mascot"];
  billion?: boolean;
}

/**
 * A claim's standing as one line. On the claim's own page it stays silent when
 * the thread below already says it: nothing has challenged the claim, or the
 * claim is an official argument, which can never answer.
 */
export function StatusMark({
  claim,
  links,
  quiet,
}: {
  claim: DebateClaim;
  links: readonly DebateLink[];
  quiet?: boolean;
}) {
  const { t } = useAppTranslation();
  const { status } = claim;
  const conceded = status === "given_up";
  if (quiet && !conceded && !claim.closed) {
    if (status === "untested" && !claim.commonGround) return null;
    if (status === "unanswered" && claim.official) return null;
  }
  const color =
    status === "unanswered" && !claim.closed
      ? D.challenge
      : status === "holding" || (claim.commonGround && status !== "disputed")
        ? D.text
        : D.soft;
  const standing =
    quiet && claim.closed && !conceded ? null : standingText(claim, links, t);
  const closed = claim.closed ? t("debate.closed") : null;
  if (!quiet)
    return (
      <Text style={[s.meta, { color }]}>
        {[standing, closed].filter(Boolean).join(" · ")}
      </Text>
    );
  // On the claim's page the two share a line where they fit, and break
  // between them, never mid-phrase, where they don't. Each carries its dot in
  // a margin that the clipped edge hides at the start of a line.
  return (
    <View style={s.standingClip}>
      <View style={s.standing}>
        {[standing, closed].map((line) =>
          line ? (
            <View key={line} style={s.standingPart}>
              <Text style={[s.meta, s.standingDot, { color }]}>·</Text>
              <Text style={[s.meta, { color }]}>{line}</Text>
            </View>
          ) : null,
        )}
      </View>
    </View>
  );
}

/** "3 changed their mind ›": who they were, and which parts did it. */
export function MindCount({
  claim,
  onPress,
  inline,
}: {
  claim: DebateClaim;
  onPress: () => void;
  /** At the end of a row of moves, not on a line of its own. */
  inline?: boolean;
}) {
  const { t } = useAppTranslation();
  const count = claim.changedMinds.length;
  if (!count) return null;
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      style={({ pressed }) => [
        inline ? s.mindsInline : s.minds,
        pressed && { opacity: 0.5 },
      ]}
      testID={`debate-minds-${claim.id}`}
    >
      <Text style={s.mindsText}>{t("debate.mind.count", { count })} ›</Text>
    </Pressable>
  );
}

/** The quoted words in full, with where they came from. */
export function Quote({ claim }: { claim: DebateClaim }) {
  const { t } = useAppTranslation();
  if (!claim.quote) return null;
  const source = claim.sourceUrl;
  return (
    <View style={s.quote}>
      <Text style={s.quoteText}>“{claim.quote}”</Text>
      {source ? (
        <Pressable
          style={s.source}
          onPress={() => void Linking.openURL(source)}
          accessibilityRole="link"
        >
          <Glyph name="link" size={12} color={D.soft} />
          <Text style={[s.meta, { flexShrink: 1 }]}>
            {new URL(source).hostname} · {t("debate.outsideSource")}
          </Text>
        </Pressable>
      ) : claim.quoteChecked ? (
        <View style={s.source}>
          <Glyph name="checked" size={13} color={D.text} />
          <Text style={[s.meta, { flexShrink: 1 }]}>
            {t("debate.fromBill")}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/**
 * The one thing about a claim's standing that the feed says, most pressing
 * first: that it waits on the reader, that it needs an answer, or that both
 * sides back it. The rest is on the claim's own page.
 */
function standing(
  claim: DebateClaim,
  t: AppTranslate,
): { text: string; color: string } | undefined {
  if (claim.waitingOnYou > 0)
    return {
      text: t("debate.turn.waitingCount", { count: claim.waitingOnYou }),
      color: D.due,
    };
  // An official argument can never answer, so it is never marked as owing one.
  if (claim.status === "unanswered" && !claim.official)
    return {
      text: t("debate.meta.unanswered", { count: claim.openChallenges }),
      color: D.challenge,
    };
  if (claim.status === "disputed")
    return { text: t("debate.status.disputed"), color: D.soft };
  // Agreement across the sides is what a debate is narrowing towards.
  if (claim.commonGround)
    return { text: t("debate.commonGround"), color: D.text };
  return undefined;
}

/**
 * One familiar symbol. A picked one fills in and says so in words, so the
 * reader never has to guess what their tap did.
 */
function Move({
  glyph,
  label,
  hint,
  onPress,
  selected,
  count,
  testID,
}: {
  glyph: Parameters<typeof Glyph>[0]["name"];
  label: string;
  hint?: string;
  onPress: () => void;
  selected?: boolean;
  count?: number;
  testID?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={selected === undefined ? undefined : { selected }}
      testID={testID}
      hitSlop={{ top: 4, bottom: 4 }}
      style={({ pressed }) => [s.move, pressed && { opacity: 0.4 }]}
    >
      <Glyph name={glyph} size={18} color={selected ? D.text : D.icon} />
      {selected ? <Text style={s.moveText}>{label}</Text> : null}
      {count ? <Text style={s.count}>{count}</Text> : null}
    </Pressable>
  );
}

export interface ClaimMoves {
  onReply: () => void;
  onHold: (holds: boolean | null) => void;
  onMenu: () => void;
  onRecord: () => void;
  onVote: (option: number) => void;
  /** Says this post changed the reader's mind. Absent on their own posts. */
  onChangeMind?: () => void;
  onMinds: () => void;
}

export function ClaimMoveRow({
  claim,
  moves,
  replies,
  note,
  mind,
}: {
  claim: DebateClaim;
  moves: ClaimMoves;
  /** Offers "Changed my mind", which belongs on replies only. */
  mind?: boolean;
  /** A few words at the end of the row. */
  note?: { text: string; color: string };
  /** How many replies sit under this one, where the page doesn't show them. */
  replies?: number;
}) {
  const { t } = useAppTranslation();
  const offersMind = !!mind && !!moves.onChangeMind;
  // The end of the row holds one thing. Who changed their mind goes there
  // unless the row is already full, and then it takes the line below.
  const mindsBelow = !!note || offersMind;
  const agrees = claim.holds === true;
  const disagrees = claim.holds === false;
  return (
    <>
      <View style={s.moves}>
        <Move
          glyph={agrees ? "holdOn" : "hold"}
          label={t(agrees ? "debate.youAgree" : "debate.agree")}
          hint={t("debate.onlyYou")}
          selected={agrees}
          onPress={() => moves.onHold(agrees ? null : true)}
          testID={`debate-hold-${claim.id}`}
        />
        <Move
          glyph={disagrees ? "rejectOn" : "reject"}
          label={t(disagrees ? "debate.youDisagree" : "debate.disagree")}
          hint={t("debate.onlyYou")}
          selected={disagrees}
          onPress={() => moves.onHold(disagrees ? null : false)}
          testID={`debate-reject-${claim.id}`}
        />
        <Move
          glyph="reply"
          count={replies}
          label={
            replies
              ? `${t("debate.reply")}. ${t("debate.replies", { count: replies })}`
              : t("debate.reply")
          }
          onPress={moves.onReply}
          testID={`debate-reply-${claim.id}`}
        />
        {offersMind ? (
          <Pressable
            onPress={moves.onChangeMind}
            accessibilityRole="button"
            hitSlop={{ top: 4, bottom: 4 }}
            style={({ pressed }) => [s.mindPill, pressed && { opacity: 0.6 }]}
            testID={`debate-change-mind-${claim.id}`}
          >
            <Text style={s.mindButton}>{t("debate.mind.button")}</Text>
          </Pressable>
        ) : null}
        {note ? (
          <Text style={[s.note, { color: note.color }]} numberOfLines={1}>
            {note.text}
          </Text>
        ) : mindsBelow ? null : (
          <MindCount claim={claim} onPress={moves.onMinds} inline />
        )}
      </View>
      {mindsBelow ? <MindCount claim={claim} onPress={moves.onMinds} /> : null}
    </>
  );
}

export function ClaimPost({
  claim,
  tag,
  tagColor,
  did,
  on,
  conceded,
  repliers = [],
  turn,
  onTurn,
  onOpen,
  moves,
}: {
  claim: DebateClaim;
  /** One or two words on what the claim does here, such as "Yes". */
  tag?: string;
  tagColor?: string;
  /** What this reply did to the claim above it, and to which of its words. */
  did?: { kind: DebateReplyKind; detail?: string };
  on?: string | null;
  /** The line a conceded claim carries in place of its moves. */
  conceded?: string;
  /** Who replied under this post, shown as faces under the line. */
  repliers?: readonly Replier[];
  /** The reader owes this reply an answer: its buttons replace the moves. */
  turn?: DebateTurn;
  onTurn?: (button: DebateTurnButton) => void;
  onOpen: () => void;
  moves: ClaimMoves;
}) {
  const { t } = useAppTranslation();
  const name = claimName(claim, t);
  const readable = !claim.hidden && claim.status !== "removed";
  const age = ageOf(claim.createdAt);
  const faces = repliers.slice(0, 3);
  const shownTag = claim.kind === "belief" ? t("debate.belief") : tag;
  const state = standing(claim, t);
  const moving = readable && claim.status !== "given_up" && !claim.closed;
  const foot = claim.status === "given_up" ? conceded : undefined;
  // Everything under a conceded claim recedes with it, but the lines a reader
  // still acts on (who changed their mind, who conceded) stay at full strength.
  const dim = claim.closed && s.dim;
  const official = claim.official ? (
    <>
      {shownTag ? (
        <Text style={[s.tag, s.fixed, tagColor && { color: tagColor }]}>
          {shownTag}
        </Text>
      ) : null}
      <Text style={s.origin} numberOfLines={1}>
        {claim.official.source}
      </Text>
    </>
  ) : null;
  const count = responsesUnder(claim);

  return (
    <Reanimated.View layout={LinearTransition.duration(240)}>
      <Pressable
        onPress={onOpen}
        style={({ pressed }) => [s.post, pressed && { opacity: 0.75 }]}
        testID={`debate-claim-${claim.id}`}
        accessible={false}
      >
        <View style={[s.rail, dim]}>
          <Face
            name={claim.author?.name ?? null}
            mascot={claim.author?.mascot}
            billion={claim.byBillion}
            official={!!claim.official}
            size={36}
          />
          {faces.length ? (
            <>
              <View style={s.thread} />
              <View style={s.faces}>
                {faces.map((reply, index) => (
                  <View
                    key={reply.key}
                    style={[s.miniFace, index > 0 && { marginLeft: -8 }]}
                  >
                    <Face
                      name={reply.name}
                      mascot={reply.mascot}
                      billion={reply.billion}
                      size={18}
                    />
                  </View>
                ))}
              </View>
            </>
          ) : null}
        </View>
        <View style={s.body}>
          {/* The name is never cut short; whatever follows it gives way. */}
          <View style={[s.head, dim]}>
            <Pressable
              onPress={moves.onRecord}
              disabled={!claim.author}
              hitSlop={8}
            >
              <Text style={s.name}>{claim.mine ? t("debate.you") : name}</Text>
            </Pressable>
            {official}
            {did ? <KindLabel kind={did.kind} /> : null}
            {shownTag && !official ? (
              <Text
                style={[s.tag, tagColor && { color: tagColor }]}
                numberOfLines={1}
              >
                {shownTag}
              </Text>
            ) : null}
            {readable ? (
              // The badge gives way before the name or what the reply did.
              <View style={s.cite}>
                <CitationPill claim={claim} onOpenQuote={onOpen} />
              </View>
            ) : null}
            <View style={{ flex: 1 }} />
            <Text style={s.age}>
              {age.unit === "now"
                ? t("debate.now")
                : t(`debate.${age.unit}`, { count: age.count })}
            </Text>
            {readable && !claim.byBillion && !claim.official ? (
              <Pressable
                onPress={moves.onMenu}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel={t("debate.more")}
              >
                <Glyph name="more" size={MENU} color={D.soft} />
              </Pressable>
            ) : (
              // Holds the menu's place, so every row's time lines up.
              <View style={{ width: MENU }} />
            )}
          </View>
          <Pressable
            onPress={onOpen}
            style={dim}
            accessibilityRole="button"
            accessibilityLabel={[
              name,
              did ? t(`debate.did.${did.kind}`) : null,
              did?.detail,
              shownTag,
              readable && on ? t("debate.onQuote", { quote: on }) : null,
              readable ? claim.body : null,
              state?.text ?? foot,
            ]
              .filter(Boolean)
              .join(". ")}
          >
            {readable ? <OnQuote quote={on} lead={did?.detail} /> : null}
            <Text
              style={[
                s.words,
                !readable && s.gone,
                claim.status === "given_up" && s.givenUp,
              ]}
            >
              {claim.hidden
                ? t("debate.hiddenByYou")
                : readable
                  ? claim.body
                  : t("debate.status.removed")}
            </Text>
          </Pressable>
          {readable ? (
            <View style={dim}>
              <Attachment claim={claim} onVote={moves.onVote} />
            </View>
          ) : null}
          {moving && turn && onTurn ? (
            <>
              <TurnButtons kind={turn.kind} noun={turn.noun} onPress={onTurn} />
              <MindCount claim={claim} onPress={moves.onMinds} />
            </>
          ) : moving ? (
            <ClaimMoveRow
              claim={claim}
              moves={moves}
              replies={count}
              note={state}
              mind={!!did}
            />
          ) : readable && (count || claim.changedMinds.length) ? (
            // A closed post takes no moves, but still says what is under it.
            <View style={s.closedRow}>
              {count ? (
                <View
                  style={[s.closedCount, dim]}
                  accessible
                  accessibilityLabel={t("debate.replies", { count })}
                >
                  <Glyph name="reply" size={18} color={D.icon} />
                  <Text style={s.count}>{count}</Text>
                </View>
              ) : null}
              <MindCount claim={claim} onPress={moves.onMinds} inline />
            </View>
          ) : null}
          {foot ? <Text style={s.foot}>{foot}</Text> : null}
        </View>
      </Pressable>
    </Reanimated.View>
  );
}

/** Room for the dot between two parts of a post's standing. */
const DOT = 14;

/** The "more" symbol's width, kept on rows that have no menu. */
const MENU = 15;

const s = StyleSheet.create({
  dim: { opacity: 0.5 },
  fixed: { flexShrink: 0 },
  cite: { flexDirection: "row", flexShrink: 100 },
  standingClip: { overflow: "hidden" },
  standing: { flexDirection: "row", flexWrap: "wrap", marginLeft: -DOT },
  standingPart: { flexDirection: "row" },
  standingDot: { width: DOT, textAlign: "center" },
  closedRow: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 20,
    marginTop: 10,
  },
  closedCount: { flexDirection: "row", alignItems: "center", gap: 6 },
  post: {
    flexDirection: "row",
    paddingHorizontal: D.page,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.line,
    paddingTop: 16,
    paddingBottom: 16,
    gap: 12,
  },
  rail: { width: 36, alignItems: "center" },
  thread: {
    flex: 1,
    width: 2,
    borderRadius: 1,
    backgroundColor: D.thread,
    marginTop: 6,
    marginBottom: 0,
  },
  faces: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 20,
  },
  miniFace: { borderRadius: 11, borderWidth: 1.5, borderColor: D.ground },
  body: { flex: 1 },
  head: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 20 },
  name: {
    ...sf.semibold,
    fontSize: 15,
    lineHeight: 20,
    color: D.name,
  },
  tag: { ...sf.medium, fontSize: 15, color: D.soft, flexShrink: 1 },
  // Smaller than the name line, so a source's full name fits beside the time.
  origin: { ...sf.medium, fontSize: 13, color: D.soft, flexShrink: 1 },
  age: { ...sf.medium, fontSize: 15, color: D.soft },
  words: {
    ...sf.medium,
    fontSize: 15,
    color: D.text,
    marginTop: 2,
    lineHeight: 21,
  },
  gone: { color: D.soft },
  givenUp: { color: D.faded, textDecorationLine: "line-through" },
  quote: {
    marginTop: 10,
    paddingLeft: 12,
    borderLeftWidth: 1.5,
    borderLeftColor: D.edge,
    gap: 6,
  },
  quoteText: {
    ...sf.medium,
    fontSize: 15,
    lineHeight: 21,
    color: D.text,
  },
  source: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    minHeight: 20,
  },
  moves: {
    flexDirection: "row",
    alignItems: "center",
    marginLeft: -8,
    marginTop: 4,
    marginBottom: -8,
    gap: 0,
  },
  move: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minWidth: 36,
    height: 36,
    paddingHorizontal: 8,
  },
  moveText: { ...sf.semibold, fontSize: 13, color: D.text },
  count: { ...sf.medium, fontSize: 15, color: D.soft },
  meta: { ...sf.medium, fontSize: 13, lineHeight: 18, color: D.soft },
  note: {
    ...sf.medium,
    flex: 1,
    fontSize: 13,
    textAlign: "right",
  },
  // The same button as "Challenge" and "Concede" on a reply that waits.
  mindPill: {
    height: 30,
    justifyContent: "center",
    paddingHorizontal: 12,
    marginLeft: 8,
    borderRadius: 15,
    backgroundColor: D.field,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: D.edge,
  },
  mindButton: { ...sf.semibold, fontSize: 13, color: D.text },
  minds: { alignSelf: "flex-start", marginTop: 8 },
  mindsInline: { marginLeft: "auto" },
  mindsText: { ...sf.medium, fontSize: 13, color: D.soft },
  foot: {
    ...sf.medium,
    fontSize: 13,
    lineHeight: 18,
    color: D.soft,
    marginTop: 8,
  },
});
