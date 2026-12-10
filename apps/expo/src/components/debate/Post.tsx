import type { ReactNode } from "react";
import type { StyleProp, TextStyle } from "react-native";
import { useCallback, useEffect, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useFocusEffect, useRouter } from "expo-router";

import type { PostKind, Resolution, Side } from "@acme/validators";

import type { QuietLine } from "./model/thread";
import type { Author } from "./ui";
import type { AppStringKey } from "~/i18n/app-strings";
import type { RouterOutputs } from "~/utils/api";
import { useRequireSignIn } from "~/components/account/SignInRequest";
import { personName } from "~/components/skills-check/navigation";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { answerWithOneTap, useWriteGate } from "./actions";
import { SourceEvidence } from "./evidence";
import {
  AFTER_SHEET_MS,
  D,
  DebateSymbol,
  DURATION,
  EASE_OUT,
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
import { settledSummary, shownSignals } from "./model/quiet";
import { isAccessibilitySize } from "./model/text-size";
import { usePendingResolutions } from "./store";
import {
  AgeText,
  Avatar,
  Chip,
  FrameworkTag,
  LinkLine,
  Pill,
  useAuthorName,
} from "./ui";

export type Reply = RouterOutputs["debate"]["thread"]["replies"][number];
export type Measure = RouterOutputs["debate"]["thread"]["debate"]["measure"];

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
  return (side: Side, measure: Measure | null) =>
    measure
      ? t(side === "yes" ? "debate.side.yesOn" : "debate.side.noOn", {
          number: measure.number,
        })
      : t(side === "yes" ? "debate.side.yes" : "debate.side.no");
}

/** "Prop 40 opponents · official voter guide", or a person's name. */
function AuthorLine({ author, after }: { author: Author; after?: ReactNode }) {
  const name = useAuthorName()(author);
  // When "Prop 43 supporters · official voter guide" doesn't fit on one
  // line, the guide moves to its own line rather than leaving a dangling dot.
  const [wraps, setWraps] = useState(false);
  const via = author.kind === "official" ? author.via : null;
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
function PostBody({
  text,
  lines,
  large,
  flash,
  quoted,
}: {
  text: string;
  lines?: number;
  large?: boolean;
  flash?: WordsFlash | null;
  quoted?: boolean;
}) {
  const { t } = useAppTranslation();
  const [open, setOpen] = useState(false);
  // The words that fit with "… more" on the last line, once laid out.
  const [clamped, setClamped] = useState<string | null>(null);
  const style = [styles.body, large && styles.bodyLarge];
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
  const key = flash?.key;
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
  if (!flash || level <= 0 || flash.end > text.length)
    return <Text style={style}>{open + text + close}</Text>;
  return (
    <Text style={style}>
      {open}
      {text.slice(0, flash.start)}
      <Text
        style={{
          backgroundColor: `rgba(255,214,10,${(0.4 * level).toFixed(3)})`,
        }}
      >
        {text.slice(flash.start, flash.end)}
      </Text>
      {text.slice(flash.end)}
      {close}
    </Text>
  );
}

function RemovedBody() {
  const { t } = useAppTranslation();
  return <Text style={styles.removed}>{t("debate.removed")}</Text>;
}

/** The words a reply answers, under a grey rule: “as the tax drives…”. */
export function QuoteBar({ text, step }: { text: string; step?: number }) {
  const { t } = useAppTranslation();
  return (
    <View style={styles.quoteBar}>
      <Text style={styles.quoteText}>
        {step ? (
          <Text style={styles.quoteStep}>
            {t("debate.onStep", { n: String(step) })}{" "}
          </Text>
        ) : null}
        “{text}”
      </Text>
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

/**
 * What a post's settled requests add to it, in one line a reader sees without
 * a tap: "Proof asked for, none given · 1 condition accepted".
 */
export function QuietLines({ lines }: { lines: QuietLine[] }) {
  const { t } = useAppTranslation();
  const settled = settledSummary(lines);
  if (!settled) return null;
  const parts = [
    settled.noProof ? t("debate.quiet.noProof") : null,
    settled.conditions
      ? t("debate.quiet.conditionAccepted", {
          count: settled.conditions,
          n: String(settled.conditions),
        })
      : null,
    settled.challenges
      ? t("debate.quiet.challengeAccepted", {
          count: settled.challenges,
          n: String(settled.challenges),
        })
      : null,
  ].filter(Boolean);
  return (
    <View style={styles.signals}>
      <Text style={styles.quiet}>{parts.join(" · ")}</Text>
    </View>
  );
}

/** Once above the replies you owe: "Waiting on you · 3". */
export function WaitingHeader({ count }: { count: number }) {
  const { t } = useAppTranslation();
  return (
    <Text style={styles.waitingHeader} accessibilityRole="header">
      {t("debate.waitingOnYou", { count })}
    </Text>
  );
}

/**
 * "Changed my mind": answers the tap at once (the symbol turns over), opens
 * the sheet that asks which parts did it, and settles into "You changed your
 * mind" once that is recorded. `quiet` draws it as an outlined chip beside a
 * reply's primary "Respond", since few people use it on every reply.
 */
export function MindButton({
  postId,
  done,
  name,
  quiet,
}: {
  postId: string;
  done: boolean;
  name: string;
  quiet?: boolean;
}) {
  const router = useRouter();
  const requireSignIn = useRequireSignIn();
  const { t } = useAppTranslation();
  const [pressed, setPressed] = useState(false);
  useFocusEffect(useCallback(() => setPressed(false), []));
  const [wasDone] = useState(done);
  const open = () =>
    requireSignIn(t("debate.signIn.mind"), () =>
      router.push({ pathname: "/debate/mind", params: { postId } }),
    );
  // Once recorded it is a status, not the button again: an outlined chip that
  // says so and opens the sheet to change what you picked.
  if (done)
    return (
      <Animated.View entering={wasDone ? undefined : fadeIn}>
        <Chip
          symbol="checkmark.circle.fill"
          symbolColor={D.accent}
          label={t("debate.mind.doneEdit")}
          accessibilityLabel={t("debate.mind.doneA11y", { name })}
          onPress={() => {
            haptic.tap();
            open();
          }}
        />
      </Animated.View>
    );
  if (quiet)
    return (
      <Chip
        symbol={SYMBOL.mindChanged}
        label={t("debate.mind.button")}
        accessibilityLabel={t("debate.mind.buttonA11y", { name })}
        onPress={() => {
          haptic.tap();
          open();
        }}
      />
    );
  return (
    <Pill
      label={t("debate.mind.button")}
      accessibilityLabel={t("debate.mind.buttonA11y", { name })}
      onPress={() => {
        haptic.tap();
        setPressed(true);
        open();
      }}
      symbolNode={<SymbolMorph on={pressed} />}
    />
  );
}

/** Two symbols in one place: the second turns in as the first turns out. */
function SymbolMorph({ on }: { on: boolean }) {
  const reduce = useReducedMotion();
  const level = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    level.value = withTiming(on ? 1 : 0, {
      duration: reduce ? DURATION.small : DURATION.enter,
      easing: EASE_OUT,
    });
  }, [on, reduce, level]);
  const offStyle = useAnimatedStyle(() => ({
    opacity: 1 - level.value,
    transform: reduce
      ? []
      : [
          { rotate: `${level.value * 180}deg` },
          { scale: 1 - level.value * 0.4 },
        ],
  }));
  const onStyle = useAnimatedStyle(() => ({
    opacity: level.value,
    transform: reduce
      ? []
      : [
          { rotate: `${(level.value - 1) * 180}deg` },
          { scale: 0.6 + level.value * 0.4 },
        ],
  }));
  return (
    <View style={styles.morph}>
      <Animated.View style={[StyleSheet.absoluteFill, offStyle]}>
        <DebateSymbol name={SYMBOL.mindChanged} size={15} color={D.text} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, onStyle]}>
        <DebateSymbol name="checkmark.circle.fill" size={15} color={D.accent} />
      </Animated.View>
    </View>
  );
}

const STATE_COPY: Record<
  | "accepted:challenge"
  | "accepted:condition"
  | "no_proof:ask_proof"
  | "answered",
  { you: AppStringKey; them: AppStringKey }
> = {
  "accepted:challenge": {
    you: "debate.state.youAcceptedChallenge",
    them: "debate.state.acceptedChallenge",
  },
  "accepted:condition": {
    you: "debate.state.youAcceptedCondition",
    them: "debate.state.acceptedCondition",
  },
  "no_proof:ask_proof": {
    you: "debate.state.youNoProof",
    them: "debate.state.noProof",
  },
  answered: { you: "debate.state.youAnswered", them: "debate.state.answered" },
};

/** A settled request says how, without judging: "You accepted this condition". */
export function RequestState({
  kind,
  resolution,
  yours,
  name,
}: {
  kind: PostKind;
  resolution: Resolution;
  yours: boolean;
  name: string;
}) {
  const { t } = useAppTranslation();
  const key =
    resolution === "answered"
      ? "answered"
      : (`${resolution}:${kind}` as keyof typeof STATE_COPY);
  const copy = STATE_COPY[key] as
    | (typeof STATE_COPY)[keyof typeof STATE_COPY]
    | undefined;
  if (!copy) return null;
  return (
    <Animated.Text style={styles.state} accessibilityLiveRegion="polite">
      {yours ? t(copy.you) : t(copy.them, { name })}
    </Animated.Text>
  );
}

/** What you owe on a request: "Add proof / I don't have proof", "Accept it / Challenge". */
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
      <>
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
        <Pill
          label={t("debate.noProof")}
          accessibilityLabel={t("debate.a11y.noProof", { name })}
          onPress={() => answerWithOneTap(reply, "no_proof", t)}
        />
      </>
    );
  return (
    <>
      <Pill
        label={t("debate.acceptIt")}
        accessibilityLabel={t(
          reply.kind === "condition"
            ? "debate.a11y.acceptCondition"
            : "debate.a11y.acceptChallenge",
          { name },
        )}
        onPress={() => answerWithOneTap(reply, "accepted", t)}
      />
      <Pill
        label={t("debate.verb.challenge")}
        dot="challenge"
        accessibilityLabel={t("debate.a11y.verbOn", {
          verb: t("debate.verb.challenge"),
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
    </>
  );
}

export function MoreButton({
  postId,
  mine,
  name,
}: {
  postId: string;
  mine: boolean;
  name: string;
}) {
  const router = useRouter();
  const { t } = useAppTranslation();
  return (
    <Pressable
      onPress={() =>
        router.push({
          pathname: "/debate/menu",
          params: { postId, mine: mine ? "1" : "0", name },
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
  targeted,
  onRespond,
  quietLines,
  flash,
  targetIsYours,
}: {
  reply: Reply;
  depth: 0 | 1;
  answers: string | null;
  debateId: string;
  targeted: boolean;
  onRespond: (reply: Reply) => void;
  quietLines: QuietLine[];
  /** The words a just-arrived reply quoted from this one. */
  flash?: WordsFlash | null;
  /** The viewer wrote the post this reply answers. */
  targetIsYours: boolean;
}) {
  const { t } = useAppTranslation();
  const name = useAuthorName()(reply.author);
  const pending = usePendingResolutions().get(reply.id);
  const resolution = pending ?? reply.resolution;
  const owed = reply.owedByYou && !pending;
  const isYou = reply.author.kind === "person" && reply.author.isYou;
  const small = depth === 1;
  return (
    <View
      style={[
        styles.reply,
        small && styles.replyNested,
        targeted && styles.targeted,
      ]}
    >
      <Avatar author={reply.author} size={small ? 28 : 36} />
      <View style={styles.replyMain}>
        <View style={styles.headRow}>
          <Text style={styles.name} maxFontSizeMultiplier={1.8}>
            {name} <VerbPast kind={reply.kind} />
            {answers ? (
              <Text style={styles.via}>
                {" "}
                {t("debate.toName", { name: answers })}
              </Text>
            ) : null}
          </Text>
          <View style={styles.headRight}>
            <AgeText when={reply.createdAt} />
            {!reply.removed ? (
              <MoreButton postId={reply.id} mine={isYou} name={name} />
            ) : null}
          </View>
        </View>
        {reply.quote ? (
          <QuoteBar
            text={reply.quote.text}
            step={reply.target.isRoot ? reply.target.stepNumber : undefined}
          />
        ) : null}
        {reply.removed ? (
          <RemovedBody />
        ) : (
          <PostBody text={reply.body} flash={flash} />
        )}
        {reply.source ? <SourceEvidence source={reply.source} /> : null}
        {reply.framework ? <FrameworkTag framework={reply.framework} /> : null}
        <SignalLines postId={reply.id} signals={reply.signals} />
        <QuietLines lines={quietLines} />
        {resolution ? (
          <RequestState
            kind={reply.kind}
            resolution={resolution}
            yours={targetIsYours}
            name={reply.target.name}
          />
        ) : null}
        {reply.removed ? null : (
          <View style={styles.foot}>
            {owed ? (
              <RequestPair reply={reply} debateId={debateId} />
            ) : resolution && pending ? null : (
              <>
                {!isYou ? (
                  <Pill
                    label={t("debate.respond")}
                    tone={targeted ? "live" : "plain"}
                    accessibilityLabel={t("debate.a11y.respondTo", { name })}
                    onPress={() => onRespond(reply)}
                  />
                ) : null}
                {!isYou ? (
                  <MindButton
                    postId={reply.id}
                    done={reply.viewer.mindChanged}
                    name={name}
                    quiet
                  />
                ) : null}
              </>
            )}
          </View>
        )}
      </View>
    </View>
  );
}

/** The argument a thread or its steps hang from. */
export function ArgumentHead({
  author,
  side,
  measure,
  body,
  removed,
  children,
  large = true,
  lines,
  flash,
  aside,
  before,
}: {
  author: Author;
  side: Side | null;
  measure: Measure | null;
  body: string;
  removed: boolean;
  children?: ReactNode;
  large?: boolean;
  lines?: number;
  flash?: WordsFlash | null;
  /** Beside the name: the ··· menu. */
  aside?: ReactNode;
  /** Between the side and the words: what a reply quotes. */
  before?: ReactNode;
}) {
  const sideLabel = useSideLabel();
  return (
    <View style={styles.head}>
      <Avatar author={author} />
      <View style={styles.replyMain}>
        <AuthorLine author={author} after={aside} />
        {side ? (
          <SideLabel side={side} label={sideLabel(side, measure)} />
        ) : null}
        {before}
        <View style={{ marginTop: 6 }}>
          {removed ? (
            <RemovedBody />
          ) : (
            <PostBody
              text={body}
              large={large}
              lines={lines}
              flash={flash}
              quoted={author.kind === "official"}
            />
          )}
        </View>
        {children}
      </View>
    </View>
  );
}

export const postStyles = StyleSheet.create({
  meta: { color: D.muted, fontSize: 13, marginTop: 6 },
  due: { color: D.owed },
});

const styles = StyleSheet.create({
  authorLine: { flexDirection: "row", alignItems: "flex-start" },
  authorText: { flexShrink: 1 },
  after: { marginLeft: "auto", paddingLeft: 8 },
  name: { color: D.text, fontSize: 15, fontWeight: "600", flexShrink: 1 },
  via: { color: D.muted, fontSize: 13, fontWeight: "400" },
  verbLabel: { fontSize: 13, fontWeight: "500" },
  inlineSymbol: { marginBottom: -2 },
  body: { color: D.text, fontSize: 15, lineHeight: 21 },
  bodyLarge: { fontSize: 17, lineHeight: 24 },
  measure: { position: "absolute", opacity: 0, left: 0, right: 0 },
  more: { color: D.secondary },
  removed: { color: D.faint, fontSize: 15, fontStyle: "italic" },
  quoteBar: {
    marginTop: 6,
    marginBottom: 4,
    borderLeftWidth: 2,
    borderLeftColor: "#48484A",
    paddingLeft: 10,
  },
  quoteText: { color: D.muted, fontSize: 14, lineHeight: 19 },
  quoteStep: { color: D.faint },
  flash: { borderRadius: 4 },
  countedLine: { flexDirection: "row", alignItems: "flex-start" },
  signalParts: { flexDirection: "row", flexWrap: "wrap", alignItems: "center" },
  signalPartsStacked: { flexDirection: "column", alignItems: "flex-start" },
  signalAfter: { flexShrink: 1 },
  signal: { color: D.secondary, fontSize: 13 },
  signals: { marginTop: 8, gap: 2 },
  quiet: { color: D.muted, fontSize: 13, paddingVertical: 2 },
  morph: { width: 15, height: 15 },
  state: { color: D.muted, fontSize: 13, marginTop: 8 },
  reply: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 14,
  },
  replyNested: { paddingLeft: 68, gap: 10, paddingTop: 10 },
  targeted: { backgroundColor: D.card },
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
  moreDots: {
    width: 32,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  foot: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  head: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
});
