import type { ReactNode } from "react";
import type { StyleProp, TextStyle } from "react-native";
import { useEffect, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, { useReducedMotion } from "react-native-reanimated";
import { useRouter } from "expo-router";

import type { PostKind, Resolution, Side } from "@acme/validators";

import type { Squiggle } from "./Squiggle";
import type { Author } from "./ui";
import type { AppStringKey } from "~/i18n/app-strings";
import type { RouterOutputs } from "~/utils/api";
import { personName } from "~/components/skills-check/navigation";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { useParticipate, useWriteGate } from "./actions";
import { BillionBody, useBillionText } from "./BillionPost";
import { SourceEvidence } from "./evidence";
import { FlagFold, flagSquiggles } from "./Flag";
import {
  AFTER_SHEET_MS,
  D,
  DebateSymbol,
  enterRow,
  fadeIn,
  haptic,
  RollingCount,
  SideLabel,
  SYMBOL,
  useFlash,
  useRolledCount,
  useSeenValue,
  VERB,
} from "./kit";
import { clampForMore } from "./model/format";
import { shownSignals } from "./model/quiet";
import { isAccessibilitySize } from "./model/text-size";
import { MoveRow, Rail, ReplyMove, rowStyles, Thumbs } from "./Row";
import { SquiggledText } from "./Squiggle";
import {
  AgeText,
  Avatar,
  Chip,
  FrameworkTag,
  LinkLine,
  Pill,
  useAuthorName,
} from "./ui";

/** Post words grow with Dynamic Type, but stop where a line still holds a few words. */
const BODY_MAX_SCALE = 1.8;

export type Reply = RouterOutputs["debate"]["thread"]["replies"][number];
export type PostView = RouterOutputs["debate"]["thread"]["post"];
/** What a debate argues about, which names its sides. */
export type DebateAbout = Pick<
  RouterOutputs["debate"]["thread"]["debate"],
  "measure" | "bill"
>;

export const VERB_PAST: Record<PostKind, AppStringKey> = {
  argument: "debate.verb.argument.past",
  challenge: "debate.verb.challenge.past",
  back_up: "debate.verb.back_up.past",
  ask_proof: "debate.verb.ask_proof.past",
  condition: "debate.verb.condition.past",
  proof: "debate.verb.proof.past",
};
export const VERB_NAME: Record<PostKind, AppStringKey> = {
  argument: "debate.verb.argument",
  challenge: "debate.verb.challenge",
  back_up: "debate.verb.back_up",
  ask_proof: "debate.verb.ask_proof",
  condition: "debate.verb.condition",
  proof: "debate.verb.proof",
};

/**
 * Proof has no colour of its own (green means backs up), so its symbol marks
 * it instead.
 */
export function VerbPast({ kind }: { kind: PostKind }) {
  const { t } = useAppTranslation();
  const look = VERB[kind];
  return (
    <Text style={[styles.verbLabel, { color: look.color }]}>
      {kind === "proof" ? (
        <>
          <DebateSymbol
            name={look.symbol}
            size={13}
            color={look.color}
            style={styles.inlineSymbol}
          />{" "}
        </>
      ) : null}
      {t(VERB_PAST[kind])}
    </Text>
  );
}

export function useSideLabel() {
  const { t } = useAppTranslation();
  return (side: Side, about: DebateAbout | null) =>
    about?.measure
      ? t(side === "yes" ? "debate.side.yesOn" : "debate.side.noOn", {
          number: about.measure.number,
        })
      : about?.bill
        ? t(side === "yes" ? "debate.side.yesBill" : "debate.side.noBill")
        : t(side === "yes" ? "debate.side.yes" : "debate.side.no");
}

/** "Prop 40 opponents · official voter guide", or a person's name. */
function AuthorLine({ author, after }: { author: Author; after?: ReactNode }) {
  const name = useAuthorName()(author);
  // When "Prop 43 supporters · official voter guide" doesn't fit on one
  // line, the guide moves to its own line rather than leaving a dangling dot.
  const [wraps, setWraps] = useState(false);
  const { t } = useAppTranslation();
  const via = author.kind === "official" ? t("debatesTab.voterGuide") : null;
  return (
    <View style={styles.authorLine}>
      <View style={styles.authorText}>
        <Text
          style={styles.name}
          maxFontSizeMultiplier={1.8}
          onTextLayout={(event) => {
            if (!wraps && event.nativeEvent.lines.length > 1) setWraps(true);
          }}
        >
          {name}
          {via && !wraps ? <Text style={styles.via}> · {via}</Text> : null}
        </Text>
        {via && wraps ? (
          <Text style={styles.via} maxFontSizeMultiplier={1.8}>
            {via}
          </Text>
        ) : null}
      </View>
      {after ? <View style={styles.after}>{after}</View> : null}
    </View>
  );
}

/** Words that run long fold to `lines` with "more" in lists; threads show them whole. */
export function PostBody({
  text,
  lines,
  large,
  flash,
  quoted,
  squiggles,
}: {
  text: string;
  lines?: number;
  large?: boolean;
  flash?: WordsFlash | null;
  quoted?: boolean;
  squiggles?: Squiggle[];
}) {
  const { t } = useAppTranslation();
  const [open, setOpen] = useState(false);
  // The words that fit with "… more" on the last line, once laid out.
  const [clamped, setClamped] = useState<string | null>(null);
  const style = [styles.body, large && styles.bodyLarge];
  if (squiggles?.length && !quoted)
    return (
      <SquiggledText
        text={text}
        squiggles={squiggles}
        style={style}
        maxFontSizeMultiplier={BODY_MAX_SCALE}
      />
    );
  if (!lines)
    return (
      <FlashText
        style={style}
        text={text}
        flash={flash ?? null}
        quoted={quoted}
      />
    );
  const shown = quoted ? `“${text}”` : text;
  return (
    <View>
      <Text
        style={style}
        maxFontSizeMultiplier={BODY_MAX_SCALE}
        numberOfLines={open ? undefined : lines}
        accessibilityLabel={clamped && !open ? shown : undefined}
      >
        {clamped && !open ? (
          <>
            {clamped}…{" "}
            <Text
              style={styles.more}
              onPress={() => setOpen(true)}
              accessibilityRole="button"
              suppressHighlighting
            >
              {t("debate.more")}
            </Text>
          </>
        ) : (
          shown
        )}
      </Text>
      {!open ? (
        <Text
          style={[style, styles.measure]}
          maxFontSizeMultiplier={BODY_MAX_SCALE}
          onTextLayout={(event) =>
            setClamped(
              clampForMore(
                event.nativeEvent.lines.map((line) => line.text),
                lines,
              ),
            )
          }
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {shown}
        </Text>
      ) : null}
    </View>
  );
}

/** Words of a post someone just answered: where in it, and which answer. */
export interface WordsFlash {
  start: number;
  end: number;
  key: string;
  /** Stays lit instead of fading. */
  held?: boolean;
}

/**
 * Text whose answered words light up and fade once when `flash.key` changes.
 * The fade is driven from JS because nested text can't take an animated style.
 */
export function FlashText({
  text,
  flash,
  style,
  quoted,
}: {
  text: string;
  flash: WordsFlash | null;
  style: StyleProp<TextStyle>;
  /** Official text, shown verbatim inside quotation marks. */
  quoted?: boolean;
}) {
  const open = quoted ? "“" : "";
  const close = quoted ? "”" : "";
  const reduce = useReducedMotion();
  const [level, setLevel] = useState(0);
  const key = flash?.held ? undefined : flash?.key;
  const lit = flash?.held ? 1 : level;
  useEffect(() => {
    if (!key) return;
    const started = Date.now();
    let frame = 0;
    const tick = () => {
      const t = (Date.now() - started) / 1200;
      const next = reduce
        ? t < 1
          ? 1
          : 0
        : t < 0.15
          ? t / 0.15
          : Math.max(0, 1 - (t - 0.15) / 0.85);
      setLevel(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [key, reduce]);
  if (!flash || lit <= 0 || flash.end > text.length)
    return (
      <Text style={style} maxFontSizeMultiplier={BODY_MAX_SCALE}>
        {open + text + close}
      </Text>
    );
  return (
    <Text style={style} maxFontSizeMultiplier={BODY_MAX_SCALE}>
      {open}
      {text.slice(0, flash.start)}
      <Text
        style={{
          backgroundColor: `rgba(255,214,10,${(0.4 * lit).toFixed(3)})`,
        }}
      >
        {text.slice(flash.start, flash.end)}
      </Text>
      {text.slice(flash.end)}
      {close}
    </Text>
  );
}

/** A removed post, or one by someone the reader blocked. */
export function RemovedBody({
  author,
  style,
}: {
  author: Author;
  style?: StyleProp<TextStyle>;
}) {
  const { t } = useAppTranslation();
  return (
    <Text style={[styles.removed, style]}>
      {t(author.kind === "blocked" ? "debate.hiddenBlocked" : "debate.removed")}
    </Text>
  );
}

/**
 * The words a reply answers, under a grey rule: on “as the tax drives…”.
 * `reworded`: Billion's summary changed since, so the words are no longer in it.
 */
export function QuoteBar({
  text,
  step,
  reworded,
}: {
  text: string;
  step?: number;
  reworded?: boolean;
}) {
  const { t } = useAppTranslation();
  return (
    <View style={styles.quoteBar}>
      <Text style={styles.quoteText} maxFontSizeMultiplier={1.8}>
        {step
          ? t("debate.onStepQuote", { n: String(step), quote: text })
          : t("debate.onQuote", { quote: text })}
      </Text>
      {reworded ? (
        <Text style={styles.quoteNote} maxFontSizeMultiplier={1.8}>
          {t("debate.quoteReworded")}
        </Text>
      ) : null}
    </View>
  );
}

/** A count that rolls inside a translated sentence: "3 changed their mind". */
function CountedLine({
  phrase,
  count,
  vars,
}: {
  phrase: AppStringKey;
  count: number;
  vars?: Record<string, string | number>;
}) {
  const { t } = useAppTranslation();
  const wordCount = useRolledCount(count);
  const MARK = "\u0001";
  const [before = "", after = ""] = t(phrase, {
    ...vars,
    count: wordCount,
    n: MARK,
  }).split(MARK);
  const flash = useFlash(count);
  return (
    <View style={styles.countedLine}>
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, styles.flash, flash]}
      />
      {before ? <Text style={styles.signal}>{before}</Text> : null}
      <RollingCount value={count} style={styles.signal} />
      <Text style={[styles.signal, styles.signalAfter]}>{after}</Text>
    </View>
  );
}

/**
 * The one grey line of signals under a post, "1 changed their mind · 1 well
 * argued ›", that opens who and why. A part at zero is left out.
 */
export function SignalLines({
  postId,
  signals,
}: {
  postId: string;
  signals: Reply["signals"];
}) {
  const router = useRouter();
  const { t } = useAppTranslation();
  // At accessibility sizes the two parts wrap mid-phrase when run together,
  // so each takes its own line.
  const stacked = isAccessibilitySize(useWindowDimensions().fontScale);
  const open = () =>
    router.push({ pathname: "/debate/why", params: { postId } });
  // A mind change is recorded from a sheet over this screen; the count waits
  // for the sheet to finish leaving, then rolls and flashes.
  const mindChanges = useSeenValue(signals.mindChanges, AFTER_SHEET_MS);
  const { wellArgued } = signals;
  const [hadMind] = useState(mindChanges > 0);
  const shown = shownSignals({ mindChanges, wellArgued });
  if (!shown) return null;
  const label = [
    shown.mindChanges
      ? t("debate.signal.mind", {
          count: shown.mindChanges,
          n: String(shown.mindChanges),
        })
      : null,
    shown.wellArguedYes
      ? t("debate.signal.wellArgued", {
          count: shown.wellArguedYes,
          n: String(shown.wellArguedYes),
          of: wellArgued.of,
        })
      : null,
  ]
    .filter(Boolean)
    .join(". ");
  return (
    <View style={styles.signals}>
      <Animated.View entering={hadMind ? undefined : enterRow}>
        <LinkLine onPress={open} accessibilityLabel={label}>
          <View
            style={[styles.signalParts, stacked && styles.signalPartsStacked]}
          >
            {shown.mindChanges ? (
              <CountedLine
                phrase="debate.signal.mind"
                count={shown.mindChanges}
              />
            ) : null}
            {shown.mindChanges && shown.wellArguedYes && !stacked ? (
              <Text style={styles.signal}> · </Text>
            ) : null}
            {shown.wellArguedYes ? (
              <CountedLine
                phrase="debate.signal.argued"
                count={shown.wellArguedYes}
              />
            ) : null}
          </View>
        </LinkLine>
      </Animated.View>
    </View>
  );
}

/** Once above the replies you owe: "Waiting on you · 3". */
export function WaitingHeader({ count }: { count: number }) {
  const { t } = useAppTranslation();
  return (
    <Text
      style={styles.waitingHeader}
      accessibilityRole="header"
      maxFontSizeMultiplier={1.6}
    >
      {t("debate.waitingOnYou", { count })}
    </Text>
  );
}

/** Ends the owed group, so the replies below read as the ones you don't owe. */
export function OthersHeader() {
  const { t } = useAppTranslation();
  return (
    <Text
      style={styles.othersHeader}
      accessibilityRole="header"
      maxFontSizeMultiplier={1.6}
    >
      {t("debate.otherReplies")}
    </Text>
  );
}

/**
 * "Changed my mind": opens the sheet that asks which parts did it, and
 * settles into "You changed your mind" once that is recorded. Always the same
 * outlined chip, as tall as the "Respond" pill beside it, since few people use
 * it on every reply.
 */
export function MindButton({
  postId,
  done,
  name,
}: {
  postId: string;
  done: boolean;
  name: string;
}) {
  const router = useRouter();
  const participate = useParticipate();
  const { t } = useAppTranslation();
  const [wasDone] = useState(done);
  const open = () => {
    haptic.tap();
    participate(t("debate.signIn.mind"), () =>
      router.push({ pathname: "/debate/mind", params: { postId } }),
    );
  };
  return (
    <Animated.View entering={done && !wasDone ? fadeIn : undefined}>
      {done ? (
        <Chip
          symbol="checkmark.circle.fill"
          symbolColor={D.accent}
          label={t("debate.mind.doneEdit")}
          accessibilityLabel={t("debate.mind.doneA11y", { name })}
          style={styles.mindChip}
          onPress={open}
        />
      ) : (
        <Chip
          symbol={SYMBOL.mindChanged}
          label={t("debate.mind.button")}
          accessibilityLabel={t("debate.mind.buttonA11y", { name })}
          style={styles.mindChip}
          onPress={open}
        />
      )}
    </Animated.View>
  );
}

/**
 * A conceded post's whole state: what it conceded to, that it's closed, and
 * the mind changes it had already earned.
 */
export function ConcededLine({ post }: { post: PostView }) {
  const { t } = useAppTranslation();
  const authorName = useAuthorName();
  const concession = post.conceded;
  if (!concession) return null;
  const name = authorName(concession.author);
  const kind = t(`debate.noun.${concession.kind}`);
  const yours = post.author.kind === "person" && post.author.isYou;
  return (
    <Animated.View entering={fadeIn} style={styles.conceded}>
      <Text style={styles.concededMain} accessibilityLiveRegion="polite">
        {yours
          ? t("debate.conceded.you", { name, kind })
          : concession.author.kind === "person" && concession.author.isYou
            ? t("debate.conceded.toYou", {
                name: authorName(post.author),
                kind,
              })
            : t("debate.conceded.them", {
                name: authorName(post.author),
                other: name,
                kind,
              })}
        {" · "}
        <AgeText when={concession.at} />
      </Text>
      <Text style={styles.concededSub}>{t("debate.conceded.closed")}</Text>
    </Animated.View>
  );
}

/**
 * A request answered with a reply says so: "You answered this". One a
 * concession closed says why it no longer waits.
 */
export function RequestState({
  resolution,
  yours,
  name,
}: {
  resolution: Resolution;
  yours: boolean;
  name: string;
}) {
  const { t } = useAppTranslation();
  if (resolution === "closed")
    return (
      <Animated.Text style={styles.state} accessibilityLiveRegion="polite">
        {t("debate.state.closed")}
      </Animated.Text>
    );
  if (resolution !== "answered") return null;
  return (
    <Animated.Text style={styles.state} accessibilityLiveRegion="polite">
      {yours
        ? t("debate.state.youAnswered")
        : t("debate.state.answered", { name })}
    </Animated.Text>
  );
}

/**
 * What you owe on a request: "Add proof" for an ask, which just waits on you,
 * or "Respond" and "Concede my argument" (naming your post) for a challenge
 * or condition.
 */
export function RequestPair({
  reply,
  debateId,
}: {
  reply: Reply;
  debateId: string;
}) {
  const router = useRouter();
  const gate = useWriteGate();
  const { t } = useAppTranslation();
  const name = useAuthorName()(reply.author);
  if (reply.kind === "ask_proof")
    return (
      <Pill
        label={t("debate.verb.proof")}
        tone="primary"
        accessibilityLabel={t("debate.a11y.addProof", { name })}
        onPress={() =>
          gate("proof", () =>
            router.push({
              pathname: "/debate/compose",
              params: { mode: "proof", debateId, targetPostId: reply.id },
            }),
          )
        }
      />
    );
  if (reply.kind !== "challenge" && reply.kind !== "condition") return null;
  return (
    <>
      <Pill
        label={t("debate.request.respond")}
        accessibilityLabel={t("debate.a11y.verbOn", {
          verb: t("debate.request.respond"),
          target: name,
        })}
        onPress={() =>
          gate(
            "challenge",
            () =>
              router.push({
                pathname: "/debate/compose",
                params: {
                  mode: "response",
                  debateId,
                  targetPostId: reply.id,
                  verb: "challenge",
                },
              }),
            personName(reply.author),
          )
        }
      />
      <Pill
        label={t("debate.concede.button", {
          kind: t(`debate.noun.${reply.target.kind ?? "argument"}`),
        })}
        accessibilityLabel={t("debate.a11y.concede", {
          name,
          kind: t(`debate.noun.${reply.kind}`),
        })}
        onPress={() => {
          haptic.tap();
          router.push({
            pathname: "/debate/concede",
            params: {
              requestId: reply.id,
              postId: reply.target.postId,
            },
          });
        }}
      />
    </>
  );
}

/**
 * A post's ··· button. Billion's posts are challenged or flagged, not
 * reported; only another person's posts offer Block.
 */
export function MoreButton({
  postId,
  author,
  name,
}: {
  postId: string;
  author: Author;
  name: string;
}) {
  const router = useRouter();
  const { t } = useAppTranslation();
  const mine = author.kind === "person" && author.isYou;
  const blockable = author.kind === "person" && !author.isYou;
  return (
    <Pressable
      onPress={() =>
        router.push({
          pathname: "/debate/menu",
          params: {
            postId,
            mine: mine ? "1" : "0",
            name,
            ...(author.kind === "billion" ? { reportable: "0" } : {}),
            ...(blockable ? { authorId: author.id } : {}),
          },
        })
      }
      style={styles.moreDots}
      hitSlop={{ top: 12, bottom: 12, left: 6, right: 6 }}
      accessibilityRole="button"
      accessibilityLabel={t("debate.a11y.more", { name })}
    >
      <DebateSymbol name={SYMBOL.more} size={17} color={D.secondary} />
    </Pressable>
  );
}

export function ReplyRow({
  reply,
  depth,
  answers,
  debateId,
  onRespond,
  flash,
  targetIsYours,
}: {
  reply: Reply;
  depth: 0 | 1;
  answers: string | null;
  debateId: string;
  onRespond: (reply: Reply) => void;
  /** The words a just-arrived reply quoted from this one. */
  flash?: WordsFlash | null;
  /** The viewer wrote the post this reply answers. */
  targetIsYours: boolean;
}) {
  const { t } = useAppTranslation();
  const name = useAuthorName()(reply.author);
  const resolution = reply.resolution;
  const owed = reply.owedByYou;
  const isYou = reply.author.kind === "person" && reply.author.isYou;
  const small = depth === 1;
  const live = !reply.removed && !reply.closed;
  const [flagsOpen, setFlagsOpen] = useState(false);
  return (
    <View style={[rowStyles.post, small && styles.replyNested]}>
      <Rail author={reply.author} size={small ? 28 : 36} dim={reply.closed} />
      <View style={rowStyles.body}>
        <View style={reply.closed && styles.dim}>
          <View style={styles.headRow}>
            <Text style={styles.headText} maxFontSizeMultiplier={1.8}>
              <Text style={rowStyles.name}>{name}</Text>{" "}
              {reply.kind === "ask_proof" && targetIsYours ? (
                <Text
                  style={[styles.verbLabel, { color: VERB.ask_proof.color }]}
                >
                  {t("debate.askedYouForProof")}
                </Text>
              ) : (
                <VerbPast kind={reply.kind} />
              )}
              {answers && !(reply.kind === "ask_proof" && targetIsYours) ? (
                <Text style={styles.via}>
                  {" "}
                  {targetIsYours
                    ? t("debate.toYou")
                    : t("debate.toName", { name: answers })}
                </Text>
              ) : null}
            </Text>
            <View style={styles.headRight}>
              <Text style={rowStyles.age}>
                <AgeText when={reply.createdAt} />
              </Text>
              {!reply.removed ? (
                <MoreButton
                  postId={reply.id}
                  author={reply.author}
                  name={name}
                />
              ) : null}
            </View>
          </View>
          {reply.quote ? (
            <QuoteBar
              text={reply.quote.text}
              step={reply.target.isRoot ? reply.target.stepNumber : undefined}
              reworded={reply.quote.reworded}
            />
          ) : null}
          {reply.removed ? (
            <RemovedBody author={reply.author} />
          ) : (
            <PostBody
              text={reply.body}
              flash={flash}
              squiggles={
                flagsOpen ? flagSquiggles(reply.body, reply.flags) : undefined
              }
            />
          )}
          {reply.source ? <SourceEvidence source={reply.source} /> : null}
          {reply.framework ? (
            <FrameworkTag framework={reply.framework} />
          ) : null}
          {reply.flags.length ? (
            <FlagFold
              flags={reply.flags}
              author={reply.author}
              open={flagsOpen}
              onToggle={() => setFlagsOpen((was) => !was)}
            />
          ) : null}
        </View>
        <SignalLines postId={reply.id} signals={reply.signals} />
        {resolution ? (
          <RequestState
            resolution={resolution}
            yours={targetIsYours}
            name={reply.target.name}
          />
        ) : null}
        {!live ? null : owed ? (
          <View style={styles.foot}>
            <RequestPair reply={reply} debateId={debateId} />
          </View>
        ) : (
          <MoveRow>
            {!isYou ? (
              <Thumbs postId={reply.id} position={reply.viewer.position} />
            ) : null}
            {!isYou ? (
              <ReplyMove
                count={0}
                onPress={() => onRespond(reply)}
                postId={reply.id}
              />
            ) : null}
            {/* A request for proof asks a question; it can't change a mind. */}
            {!isYou && reply.kind !== "ask_proof" ? (
              <View style={styles.mindSlot}>
                <MindButton
                  postId={reply.id}
                  done={reply.viewer.mindChanged}
                  name={name}
                />
              </View>
            ) : null}
          </MoveRow>
        )}
      </View>
    </View>
  );
}

/** Who wrote a post and what it argues, beside their picture. */
export function ArgumentIdentity({
  author,
  side,
  about,
  aside,
}: {
  author: Author;
  side: Side | null;
  about: DebateAbout | null;
  /** Beside the name: the ··· menu. */
  aside?: ReactNode;
}) {
  const { t } = useAppTranslation();
  const sideLabel = useSideLabel();
  return (
    <View style={styles.headIdentity}>
      <Avatar author={author} size={40} />
      <View style={styles.headWho}>
        <AuthorLine author={author} after={aside} />
        {side ? (
          <SideLabel
            side={side}
            label={
              author.kind === "billion" || author.kind === "official"
                ? t(
                    side === "yes"
                      ? "debate.billion.caseFor"
                      : "debate.billion.caseAgainst",
                  )
                : sideLabel(side, about)
            }
          />
        ) : null}
      </View>
    </View>
  );
}

/**
 * The post a thread or its steps hang from, as Nacho's focused post: the
 * picture and name on one line, the words full width and larger beneath.
 */
export function ArgumentHead({
  author,
  side,
  about,
  body,
  removed,
  children,
  large = true,
  lines,
  flash,
  aside,
  before,
  squiggles,
}: {
  author: Author;
  side: Side | null;
  about: DebateAbout | null;
  body: string;
  removed: boolean;
  squiggles?: Squiggle[];
  children?: ReactNode;
  large?: boolean;
  lines?: number;
  flash?: WordsFlash | null;
  /** Beside the name: the ··· menu. */
  aside?: ReactNode;
  /** Between the name and the words: what a reply quotes. */
  before?: ReactNode;
}) {
  return (
    <View style={styles.head}>
      <ArgumentIdentity
        author={author}
        side={side}
        about={about}
        aside={aside}
      />
      {before}
      <View style={{ marginTop: 10 }}>
        {removed ? (
          <RemovedBody author={author} />
        ) : author.kind === "billion" ? (
          <BillionHeadBody about={about} side={side} body={body} />
        ) : (
          <PostBody
            text={body}
            large={large}
            lines={lines}
            flash={flash}
            quoted={author.kind === "official"}
            squiggles={squiggles}
          />
        )}
      </View>
      {children}
    </View>
  );
}

/** Billion's post on its own page: every point open, in the reader's language. */
function BillionHeadBody({
  about,
  side,
  body,
}: {
  about: DebateAbout | null;
  side: Side | null;
  body: string;
}) {
  const text = useBillionText(about?.bill?.id, side, body);
  return <BillionBody text={text} initiallyOpen large />;
}

export const postStyles = StyleSheet.create({
  meta: { color: D.muted, fontSize: 13, marginTop: 6 },
  due: { color: D.owed },
});

const styles = StyleSheet.create({
  authorLine: { flexDirection: "row", alignItems: "flex-start" },
  authorText: { flexShrink: 1 },
  after: { marginLeft: "auto", paddingLeft: 8 },
  name: { color: D.name, fontSize: 15, fontWeight: "600", flexShrink: 1 },
  via: { color: D.soft, fontSize: 13, fontWeight: "500" },
  verbLabel: { fontSize: 13, fontWeight: "500" },
  inlineSymbol: { marginBottom: -2 },
  body: { color: D.text, fontSize: 15, lineHeight: 21, fontWeight: "500" },
  bodyLarge: { fontSize: 18, lineHeight: 26 },
  measure: { position: "absolute", opacity: 0, left: 0, right: 0 },
  more: { color: D.secondary },
  removed: { color: D.faint, fontSize: 15, fontStyle: "italic" },
  quoteBar: {
    marginTop: 4,
    marginBottom: 4,
    borderLeftWidth: 1.5,
    borderLeftColor: D.edge,
    paddingLeft: 10,
  },
  quoteText: { color: D.soft, fontSize: 14, lineHeight: 19, fontWeight: "500" },
  quoteStep: { color: D.faint },
  quoteNote: { color: D.faint, fontSize: 13, lineHeight: 18, marginTop: 2 },
  flash: { borderRadius: 4 },
  countedLine: { flexDirection: "row", alignItems: "flex-start" },
  signalParts: { flexDirection: "row", flexWrap: "wrap", alignItems: "center" },
  signalPartsStacked: { flexDirection: "column", alignItems: "flex-start" },
  signalAfter: { flexShrink: 1 },
  signal: { color: D.secondary, fontSize: 13 },
  signals: { marginTop: 8, gap: 2 },
  quiet: { color: D.muted, fontSize: 13, paddingVertical: 2 },
  mindChip: { minHeight: 34 },
  state: { color: D.muted, fontSize: 13, marginTop: 8 },
  dim: { opacity: 0.5 },
  conceded: {
    backgroundColor: D.card,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 16,
    gap: 2,
  },
  concededMain: { color: D.text, fontSize: 13, lineHeight: 19 },
  concededSub: { color: D.muted, fontSize: 13, lineHeight: 19 },
  replyNested: { paddingLeft: 64, gap: 10, paddingTop: 10 },
  headText: { flexShrink: 1, fontSize: 15, lineHeight: 20 },
  mindSlot: { marginLeft: 4 },
  replyMain: { flex: 1, minWidth: 0 },
  headRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  headRight: {
    marginLeft: "auto",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  waitingHeader: {
    color: D.owed,
    fontSize: 13,
    fontWeight: "600",
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 2,
  },
  othersHeader: {
    color: D.muted,
    fontSize: 13,
    fontWeight: "600",
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 2,
  },
  moreDots: {
    width: 32,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  foot: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  head: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16 },
  headIdentity: { flexDirection: "row", alignItems: "center", gap: 12 },
  headWho: { flex: 1, minWidth: 0 },
});
