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

import type { DebateClaim, DebateRecord, DebateTurn } from "~/hooks/useDebate";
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

/** Where a claim stands, in words; a retreat says who changed the mind. */
export function standingText(claim: DebateClaim, t: AppTranslate): string {
  if (claim.status === "given_up" && claim.gaveUpFor)
    return t("debate.status.gaveUpFor", { name: claim.gaveUpFor });
  if (claim.commonGround && claim.status !== "unanswered")
    return t("debate.commonGround");
  return t(`debate.status.${claim.status}`);
}

export function StatusMark({ claim }: { claim: DebateClaim }) {
  const { t } = useAppTranslation();
  const { status } = claim;
  const color =
    status === "unanswered"
      ? D.challenge
      : status === "holding" || (claim.commonGround && status !== "disputed")
        ? D.text
        : D.soft;
  return (
    <Text style={[s.meta, { color }]}>
      {standingText(claim, t)}
      {claim.closed ? ` · ${t("debate.closed")}` : ""}
    </Text>
  );
}

/** "3 changed their mind ›": who they were, and which parts did it. */
export function MindCount({
  claim,
  onPress,
}: {
  claim: DebateClaim;
  onPress: () => void;
}) {
  const { t } = useAppTranslation();
  const count = claim.changedMinds.length;
  if (!count) return null;
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      style={({ pressed }) => [s.minds, pressed && { opacity: 0.5 }]}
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
 * The one thing about a claim's standing that the feed says: that it needs an
 * answer, or that the argument about it goes in a circle. The rest is on the
 * claim's own page.
 */
function standing(
  claim: DebateClaim,
  t: AppTranslate,
): { text: string; color: string } | undefined {
  if (claim.status === "unanswered")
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
}: {
  claim: DebateClaim;
  moves: ClaimMoves;
  /** A few words at the end of the row. */
  note?: { text: string; color: string };
  /** How many claims answer this one, where the list doesn't show them. */
  replies?: number;
}) {
  const { t } = useAppTranslation();
  const agrees = claim.holds === true;
  const disagrees = claim.holds === false;
  return (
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
      {moves.onChangeMind ? (
        <Pressable
          onPress={moves.onChangeMind}
          accessibilityRole="button"
          hitSlop={{ top: 4, bottom: 4 }}
          style={({ pressed }) => [s.move, pressed && { opacity: 0.4 }]}
          testID={`debate-change-mind-${claim.id}`}
        >
          <Text style={s.mindButton}>{t("debate.mind.button")}</Text>
        </Pressable>
      ) : null}
      {note ? (
        <Text style={[s.note, { color: note.color }]} numberOfLines={1}>
          {note.text}
        </Text>
      ) : null}
    </View>
  );
}

export function ClaimPost({
  claim,
  tag,
  tagColor,
  did,
  on,
  replies = [],
  responses,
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
  /** Claims that challenge or back this one, shown as faces under the line. */
  replies?: DebateClaim[];
  /** Every response under an argument, where the list shows only the top. */
  responses?: number;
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
  const faces = replies.slice(0, 2);
  const shownTag = claim.kind === "belief" ? t("debate.belief") : tag;
  const state = standing(claim, t);
  const moving = readable && claim.status !== "given_up" && !claim.closed;
  // A conceded claim says why, and that its thread is over.
  const foot =
    claim.status === "given_up"
      ? `${
          claim.gaveUpFor
            ? t("debate.status.gaveUpFor", { name: claim.gaveUpFor })
            : t("debate.status.given_up")
        } · ${t("debate.closed")}`
      : undefined;
  const count = responses ?? replies.length;

  return (
    <Reanimated.View
      layout={LinearTransition.duration(240)}
      // Everything under a conceded claim recedes with it.
      style={claim.closed && { opacity: 0.5 }}
    >
      <Pressable
        onPress={onOpen}
        style={({ pressed }) => [s.post, pressed && { opacity: 0.75 }]}
        testID={`debate-claim-${claim.id}`}
        accessible={false}
      >
        <View style={s.rail}>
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
              <View style={[s.faces, moving && s.facesByMoves]}>
                {faces.map((reply, index) => (
                  <View
                    key={reply.id}
                    style={[s.miniFace, index > 0 && { marginLeft: -6 }]}
                  >
                    <Face
                      name={reply.author?.name ?? null}
                      mascot={reply.author?.mascot}
                      billion={reply.byBillion}
                      size={18}
                    />
                  </View>
                ))}
              </View>
            </>
          ) : null}
        </View>
        <View style={s.body}>
          <View style={s.head}>
            <Pressable
              onPress={moves.onRecord}
              disabled={!claim.author}
              hitSlop={8}
              style={{ flexShrink: 1 }}
            >
              <Text style={s.name} numberOfLines={1}>
                {claim.mine ? t("debate.you") : name}
              </Text>
            </Pressable>
            {claim.official ? (
              <Text style={s.tag} numberOfLines={1}>
                · {claim.official.source}
              </Text>
            ) : null}
            {did ? <KindLabel kind={did.kind} detail={did.detail} /> : null}
            {shownTag ? (
              <Text
                style={[s.tag, tagColor && { color: tagColor }]}
                numberOfLines={1}
              >
                {shownTag}
              </Text>
            ) : null}
            {readable ? (
              <CitationPill claim={claim} onOpenQuote={onOpen} />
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
                <Glyph name="more" size={15} color={D.soft} />
              </Pressable>
            ) : null}
          </View>
          <Pressable
            onPress={onOpen}
            accessibilityRole="button"
            accessibilityLabel={[
              name,
              did ? t(`debate.did.${did.kind}`) : null,
              shownTag,
              readable && on ? t("debate.onQuote", { quote: on }) : null,
              readable ? claim.body : null,
              state?.text ?? foot,
            ]
              .filter(Boolean)
              .join(". ")}
          >
            {readable ? <OnQuote quote={on} /> : null}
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
          {readable ? <Attachment claim={claim} onVote={moves.onVote} /> : null}
          {moving && turn && onTurn ? (
            <>
              <Text style={s.due}>{t("debate.turn.waiting")}</Text>
              <TurnButtons kind={turn.kind} noun={turn.noun} onPress={onTurn} />
            </>
          ) : moving ? (
            <ClaimMoveRow
              claim={claim}
              moves={moves}
              replies={count}
              note={state}
            />
          ) : null}
          {moving && claim.waitingOnYou > 0 && !turn ? (
            <Text style={s.due} testID={`debate-waiting-${claim.id}`}>
              {t("debate.turn.waitingCount", { count: claim.waitingOnYou })}
            </Text>
          ) : null}
          {readable ? (
            <MindCount claim={claim} onPress={moves.onMinds} />
          ) : null}
          {foot ? <Text style={s.foot}>{foot}</Text> : null}
        </View>
      </Pressable>
    </Reanimated.View>
  );
}

const s = StyleSheet.create({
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
  facesByMoves: { height: 20 },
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
  meta: { ...sf.medium, fontSize: 13, color: D.soft },
  note: {
    ...sf.medium,
    flex: 1,
    fontSize: 13,
    textAlign: "right",
  },
  mindButton: { ...sf.semibold, fontSize: 13, color: D.text },
  minds: { alignSelf: "flex-start", marginTop: 8 },
  mindsText: { ...sf.medium, fontSize: 13, color: D.soft },
  due: { ...sf.semibold, fontSize: 13, color: D.due, marginTop: 8 },
  foot: {
    ...sf.medium,
    fontSize: 15,
    lineHeight: 20,
    color: D.soft,
    marginTop: 8,
  },
});
