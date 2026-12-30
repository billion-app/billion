import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Alert,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
// The quote handles are gesture-handler pans; its ScrollView lets them win a drag.
import { ScrollView } from "react-native-gesture-handler";
import Animated, {
  FadeIn,
  FadeOut,
  LinearTransition,
  ReduceMotion,
  useAnimatedKeyboard,
  useAnimatedStyle,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useNavigation, useRouter } from "expo-router";
import { usePreventRemove } from "expo-router/build/react-navigation/core";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import type { Framework, ResponseVerb } from "@acme/validators";
import {
  FRAMEWORKS,
  GATED_KINDS,
  isCheckedKind,
  MAX_POST_CHARS,
  RESPONSE_VERBS,
} from "@acme/validators";

import type { DebateTopic } from "../debates/TopicRow";
import type { ComposerTarget, Verdict } from "./model/composer";
import type { QuoteRange } from "./model/quote-words";
import type { Squiggle, SquiggleTone } from "./Squiggle";
import { ProfileFace } from "~/components/DigestProfileMark";
import {
  isLockedVerb,
  openSkillsCheckLock,
} from "~/components/skills-check/navigation";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { touchArgument } from "~/hooks/useMyArguments";
import { trpc, trpcClient } from "~/utils/api";
import { openClash, refreshDebates } from "./actions";
import { useShownBody } from "./BillionPost";
import {
  clearEvidenceDraft,
  QUOTE_SOURCE_ROUTE,
  useEvidenceDraft,
} from "./evidence";
import { AnswerCard, ProblemNotes } from "./Flag";
import { Glyph } from "./glyphs";
import { Face } from "./karma/parts";
import {
  AFTER_SHEET_MS,
  D,
  DebateSymbol,
  DURATION,
  EASE_OUT,
  haptic,
  PressScale,
  SIDE_COLOR,
  SYMBOL,
} from "./kit";
import { MissingOptionRow } from "./MissingOptionRow";
import {
  argumentInput,
  canPost,
  composerReducer,
  draftOf,
  hasDraft,
  initialComposer,
  openCard,
  respondInput,
  shownFailure,
  shownProblems,
  stepTexts,
  wantsCheck,
} from "./model/composer";
import { debateProblem, problemCopy } from "./model/problems";
import { defaultQuote } from "./model/quote-words";
import { VERB_NAME, VERB_PAST } from "./Post";
import { PostingLog } from "./PostingLog";
import {
  QuestionHeading,
  questionOfTopic,
  QuestionSheet,
} from "./QuestionPicker";
import { QuoteSelector } from "./QuoteSelector";
import { useSquiggles } from "./Squiggle";
import { StepEditor } from "./StepEditor";
import { StepNumber } from "./Steps";
import { markStepActivity, toast } from "./store";
import {
  Avatar,
  FRAMEWORK_NAME,
  M,
  Pill,
  Skeleton,
  useAuthorName,
  useOffline,
} from "./ui";
import { useSheetTop } from "./useSheetTop";

const appear = FadeIn.duration(DURATION.enter)
  .easing(EASE_OUT)
  .reduceMotion(ReduceMotion.System);
const leave = FadeOut.duration(DURATION.small).reduceMotion(
  ReduceMotion.System,
);
const settle = LinearTransition.duration(DURATION.enter)
  .easing(EASE_OUT)
  .reduceMotion(ReduceMotion.System);

const SUGGEST_AFTER_MS = 900;
const INPUT_PAD_TOP = 5;

const PLACEHOLDER = {
  challenge: "debate.compose.placeholder.challenge",
  back_up: "debate.compose.placeholder.back_up",
  ask_proof: "debate.compose.placeholder.ask_proof",
  condition: "debate.compose.placeholder.condition",
  proof: "debate.compose.placeholder.proof",
  argument: "debate.compose.placeholder.argument",
} as const;

interface CheckedDraft {
  body: string;
  argumentSteps: string[];
  debateId: string | undefined;
  postId: string | null;
  stepId: string | null;
  verb: ResponseVerb | "proof" | "argument";
  quote: QuoteRange | null;
  targetText: string | null;
}

/** A check that can't run lifts any old flag; the server re-checks on Post. */
function askCheck(draft: CheckedDraft, forDraft: string): Promise<Verdict> {
  const {
    body,
    argumentSteps,
    debateId,
    postId,
    stepId,
    verb,
    quote,
    targetText,
  } = draft;
  const unchecked = { forDraft, problems: [], moveToStepId: null, seal: null };
  if (!debateId) return Promise.resolve(unchecked);
  return trpcClient.debate.suggest
    .mutate({
      debateId,
      ...(postId ? { targetPostId: postId } : {}),
      ...(stepId ? { targetStepId: stepId } : {}),
      verb,
      body: body.trim(),
      ...(argumentSteps.length ? { argumentSteps } : {}),
      ...(quote && targetText
        ? {
            quote: { ...quote, text: targetText.slice(quote.start, quote.end) },
          }
        : {}),
    })
    .then((result) => ({
      forDraft,
      problems: result.problems,
      moveToStepId: result.moveToStepId,
      seal: result.seal,
    }))
    .catch(() => unchecked);
}

export function Composer({
  target: opened,
  verb: openedVerb,
}: {
  target: ComposerTarget;
  verb?: ResponseVerb;
}) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const sheetTop = useSheetTop();
  const keyboard = useAnimatedKeyboard();
  // With the keyboard down, clear the home indicator; with it up, the
  // keyboard already covers that strip.
  const avoidKeyboard = useAnimatedStyle(() => ({
    paddingBottom: Math.max(keyboard.height.value, insets.bottom),
  }));
  const authorName = useAuthorName();
  const offline = useOffline();
  const [state, dispatch] = useReducer(
    composerReducer,
    initialComposer(opened, openedVerb),
  );
  const [draftKey] = useState(
    () => `compose-${Date.now()}-${Math.random().toString(36).slice(2)}`,
  );
  const [pickingVerb, setPickingVerb] = useState(false);
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<DebateTopic | null>(null);
  const [extra, setExtra] = useState<"steps" | "framework" | null>(null);
  const queryClient = useQueryClient();
  const topics = useQuery({
    ...trpc.debate.topics.queryOptions(),
    enabled: opened.mode === "argument" && !opened.debateId,
  });
  const afterSent = useRef<{ movedTo: number; stepId: string } | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const [pickingWords, setPickingWords] = useState(false);
  const scrollLayout = useRef({
    view: 0,
    draft: 0,
    main: 0,
    notes: 0,
    notesHeight: 0,
  });
  const bodyRef = useRef<TextInput>(null);
  const source = useEvidenceDraft(draftKey);
  const viewer = useQuery(trpc.debate.viewer.queryOptions()).data;
  const { target } = state;

  const postId = target.mode === "argument" ? null : target.postId;
  const stepId = target.mode === "response" ? target.stepId : null;
  const thread = useQuery({
    ...trpc.debate.thread.queryOptions({ postId: postId ?? "" }),
    enabled: !!postId,
  });
  const wantSteps = !!stepId || !!state.suggestion?.moveToStepId;
  const steps = useQuery({
    ...trpc.debate.steps.queryOptions({ postId: postId ?? "" }),
    enabled: !!postId && wantSteps,
  });
  const debate = useQuery({
    ...trpc.debate.get.queryOptions({ id: target.debateId }),
    enabled: target.mode === "argument" && !!target.debateId,
  });

  // The inbox opens a response without knowing its debate; the thread does.
  const debateId =
    target.mode === "argument"
      ? target.debateId
      : (thread.data?.debate.id ?? target.debateId);
  const step = stepId
    ? steps.data?.steps.find((s) => s.id === stepId)
    : undefined;
  const postText = useShownBody(
    thread.data?.post,
    thread.data?.debate.bill?.id,
  );
  const targetText =
    target.mode === "argument" ? null : stepId ? step?.text : postText;

  useEffect(() => {
    if (targetText == null || state.quote) return;
    dispatch({
      type: "quoted",
      quote:
        target.mode === "proof"
          ? { start: 0, end: targetText.length }
          : defaultQuote(targetText),
    });
  }, [targetText, state.quote, target.mode]);

  const { body, verb, quote } = state;
  const checkable = wantsCheck(state);
  const forDraft = draftOf(state);
  const { steps: drafts } = state;
  const argumentSteps = useMemo(() => stepTexts(drafts), [drafts]);
  useEffect(() => {
    if (!checkable || !debateId) return;
    const timer = setTimeout(() => {
      const draft = {
        body,
        argumentSteps,
        debateId,
        postId,
        stepId,
        verb,
        quote,
        targetText: targetText ?? null,
      };
      void askCheck(draft, forDraft).then((verdict) =>
        dispatch({ type: "checked", verdict }),
      );
    }, SUGGEST_AFTER_MS);
    return () => clearTimeout(timer);
  }, [
    checkable,
    forDraft,
    body,
    argumentSteps,
    verb,
    quote,
    debateId,
    postId,
    stepId,
    targetText,
  ]);

  useEffect(() => {
    if (state.send.status !== "sent") return;
    router.back();
    const moved = afterSent.current;
    if (moved)
      toast.show({
        message: t("debate.toast.postedOnStep", { n: String(moved.movedTo) }),
        action: {
          label: t("debate.toast.open"),
          run: () =>
            router.push({
              pathname: "/debate/step/[stepId]",
              params: { stepId: moved.stepId },
            }),
        },
      });
  }, [state.send.status, router, t]);

  usePreventRemove(hasDraft(state), ({ data }) => {
    Alert.alert(t("debate.compose.discardTitle"), undefined, [
      { text: t("debate.compose.keep"), style: "cancel" },
      {
        text: t("debate.compose.discard"),
        style: "destructive",
        onPress: () => {
          clearEvidenceDraft(draftKey);
          navigation.dispatch(data.action);
        },
      },
    ]);
  });

  const post = async () => {
    if (!canPost(state)) return;
    dispatch({ type: "sendStarted" });
    const sourceInput = source?.input ?? null;
    try {
      let postedId: string;
      if (target.mode === "argument") {
        const input = argumentInput(state, sourceInput);
        if (!input) return;
        postedId = (await trpcClient.debate.postArgument.mutate(input)).id;
        touchArgument(postedId, "posted", input.debateId);
      } else {
        const input =
          targetText != null
            ? respondInput(state, targetText, sourceInput)
            : null;
        if (!input) return;
        postedId = (await trpcClient.debate.respond.mutate(input)).id;
        if (target.mode === "response")
          touchArgument(target.postId, "replied", target.debateId);
        if (input.targetStepId)
          markStepActivity(input.targetStepId, input.verb);
      }
      trpcClient.debate.clashAfterPost
        .mutate({ postId: postedId })
        .then(({ clash }) => {
          if (clash) openClash(router, clash);
        })
        .catch(() => undefined);
      haptic.commit();
      clearEvidenceDraft(draftKey);
      void refreshDebates();
      AccessibilityInfo.announceForAccessibility(t("debate.toast.posted"));
      const movedTo =
        target.mode === "response" &&
        opened.mode === "response" &&
        target.stepId !== opened.stepId &&
        step
          ? step.position + 1
          : null;
      afterSent.current = movedTo && stepId ? { movedTo, stepId } : null;
      dispatch({ type: "sent" });
    } catch (error) {
      const problem = debateProblem(error);
      dispatch({ type: "sendFailed", problem });
      if (
        problem.kind === "rule" &&
        problem.code === "CHECK_REQUIRED" &&
        state.verb !== "proof" &&
        state.verb !== "ask_proof"
      ) {
        openSkillsCheckLock(router, state.verb);
        return;
      }
      haptic.warning();
      AccessibilityInfo.announceForAccessibility(
        t(problemCopy(problem, offline)),
      );
      if (problem.kind === "rule" && problem.code === "FLAGGED") {
        // Asking again shows the server's verdict, sealed so the next Post is
        // judged by the problems shown here.
        const verdict = await askCheck(
          {
            body: state.body,
            argumentSteps: stepTexts(state.steps),
            debateId,
            postId,
            stepId,
            verb: state.verb,
            quote: state.quote,
            targetText: targetText ?? null,
          },
          draftOf(state),
        );
        dispatch({ type: "checked", verdict });
        return;
      }
      if (problem.kind === "rule" && problem.code === "QUOTE_MISMATCH") {
        await thread.refetch();
        if (stepId) await steps.refetch();
      }
    }
  };

  const chooseVerb = (next: ResponseVerb) => {
    haptic.tap();
    setPickingVerb(false);
    if (viewer?.signedIn && !viewer.checkPassedAt && isLockedVerb(next)) {
      openSkillsCheckLock(router, next);
      return;
    }
    if (next === "ask_proof" && viewer?.signedIn && viewer.askProofLeft === 0) {
      haptic.warning();
      toast.show({ message: t("debate.problem.askProofCap") });
      return;
    }
    dispatch({ type: "verbChosen", verb: next });
  };

  const moveToStep = (id: string) => {
    const to = steps.data?.steps.find((s) => s.id === id);
    if (!to) return;
    haptic.tap();
    dispatch({ type: "movedToStep", stepId: id, quote: defaultQuote(to.text) });
  };

  /** A ballot question has no stored debate until it is first opened. */
  const pick = async (topic: DebateTopic) => {
    haptic.tap();
    setPicking(false);
    const to = topic.open;
    try {
      const id =
        to.kind === "debate"
          ? to.id
          : (
              await queryClient.fetchQuery(
                trpc.debate.forCrux.queryOptions({
                  number: to.number,
                  cruxId: to.cruxId,
                  electionDate: to.electionDate,
                }),
              )
            ).id;
      setPicked(topic);
      dispatch({ type: "debatePicked", debateId: id });
      // The sheet has to be gone before the field can take the keyboard.
      setTimeout(() => bodyRef.current?.focus(), AFTER_SHEET_MS);
    } catch (error) {
      toast.show({ message: t(problemCopy(debateProblem(error), offline)) });
    }
  };

  const title =
    target.mode === "argument"
      ? t("debatesTab.newPost")
      : target.mode === "proof"
        ? t("debate.verb.proof")
        : "";
  const sending = state.send.status === "sending";
  const failed = shownFailure(state);
  const ready = canPost(state);
  const targetPost = thread.data?.post;
  const suggestionStep = state.suggestion
    ? steps.data?.steps.find((s) => s.id === state.suggestion?.moveToStepId)
    : undefined;
  const problems = shownProblems(state);
  const open = problems.filter((p) => !p.answered);
  const card = openCard(state);
  const squiggles = problems.flatMap((p) => {
    if (!p.bodyRange) return [];
    const tone: SquiggleTone =
      p.key === card?.problem.key ? "lit" : p.answered ? "answered" : "open";
    return [{ ...p.bodyRange, tone }];
  });
  const blocked = open.length > 0 && !sending;
  const flagged = problems.length > 0;
  const cardKey = card?.problem.key;
  const revealing = flagged || !!cardKey;
  const reveal = useCallback(() => {
    const { view, draft, main, notes, notesHeight } = scrollLayout.current;
    const top = draft + main + notes;
    const fit = top + notesHeight + 12 - view;
    const y = Math.min(top - 8, Math.max(draft - 8, fit));
    scrollRef.current?.scrollTo({ y: Math.max(0, y) });
  }, []);
  useEffect(() => {
    if (!revealing) return;
    // After the new card lays out and takes focus, which scrolls on its own.
    const timer = setTimeout(reveal, 120);
    return () => clearTimeout(timer);
  }, [revealing, cardKey, reveal]);
  const openFirst = () => {
    const [first] = open;
    if (!first) return;
    haptic.warning();
    dispatch({ type: "answerOpened", key: first.key });
  };
  const editWords = () => {
    const range = card?.problem.bodyRange;
    dispatch({ type: "answerKeptForEdit" });
    bodyRef.current?.focus();
    if (range) bodyRef.current?.setSelection(range.start, range.end);
  };

  const isNew = target.mode === "argument";
  const stored = debate.data;
  const question = picked
    ? questionOfTopic(picked)
    : stored
      ? {
          question: stored.bill?.title ?? stored.question,
          measure: stored.measure ? String(stored.measure.number) : undefined,
          bill: stored.bill?.number,
          seed: stored.id,
        }
      : null;
  const postButton = blocked ? (
    <PressScale
      onPress={openFirst}
      style={[styles.post, styles.postBlocked]}
      accessibilityRole="button"
      accessibilityLabel={t("debate.flag.postLeftA11y", {
        count: open.length,
      })}
      accessibilityHint={t("debate.flag.postLeftHint")}
      accessibilityState={{ disabled: true }}
      testID="debate-post-blocked"
    >
      <Text
        style={styles.postBlockedText}
        numberOfLines={1}
        maxFontSizeMultiplier={1.3}
      >
        {t("debate.compose.post")} ·{" "}
        <Text style={styles.postLeft}>
          {t("debate.flag.left", { count: open.length })}
        </Text>
      </Text>
    </PressScale>
  ) : (
    <PressScale
      onPress={() => void post()}
      disabled={!ready}
      style={[styles.post, !ready && !sending && styles.postOff]}
      accessibilityRole="button"
      accessibilityLabel={
        sending ? t("debate.compose.posting") : t("debate.compose.post")
      }
      accessibilityState={{ disabled: !ready, busy: sending }}
    >
      {sending ? (
        <ActivityIndicator color="#000" size="small" />
      ) : (
        <Text style={styles.postText} maxFontSizeMultiplier={1.3}>
          {t("debate.compose.post")}
        </Text>
      )}
    </PressScale>
  );

  return (
    // The sheet reaches the bottom of the screen, so the keyboard covers
    // exactly its height. KeyboardAvoidingView measures from the window's top
    // and misses the gap above a modal sheet.
    <Animated.View
      style={[styles.sheet, Platform.OS === "ios" ? avoidKeyboard : null]}
    >
      <View style={[styles.top, { marginTop: sheetTop }]}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={8}
          accessibilityRole="button"
          style={styles.topSide}
        >
          <Text style={styles.cancel} maxFontSizeMultiplier={1.3}>
            {t("debate.compose.cancel")}
          </Text>
        </Pressable>
        <Text
          style={styles.title}
          accessibilityRole="header"
          numberOfLines={1}
          maxFontSizeMultiplier={1.3}
        >
          {title}
        </Text>
        <View style={[styles.topSide, { alignItems: "flex-end" }]}>
          {isNew ? null : postButton}
        </View>
      </View>
      <View style={styles.hair} />

      <View style={styles.body}>
        <ScrollView
          ref={scrollRef}
          onLayout={(event) => {
            const { height } = event.nativeEvent.layout;
            if (height === scrollLayout.current.view) return;
            scrollLayout.current.view = height;
            if (revealing) reveal();
          }}
          keyboardShouldPersistTaps="handled"
          scrollEnabled={!pickingWords}
          contentContainerStyle={{ paddingBottom: 32 }}
        >
          {target.mode !== "argument" ? (
            <View style={styles.threadRow}>
              <View style={styles.rail}>
                {targetPost ? (
                  <Avatar author={targetPost.author} size={36} />
                ) : null}
                <View style={styles.railLine} />
              </View>
              <View style={styles.threadMain}>
                <View style={styles.quoteCard}>
                  {targetPost && targetText != null && state.quote ? (
                    <>
                      <Text style={styles.quoteWho}>
                        {stepId && step
                          ? t("debate.compose.stepOf", {
                              argument:
                                targetPost.author.kind === "official"
                                  ? t(
                                      targetPost.side === "yes"
                                        ? "debate.post.title.supporters"
                                        : targetPost.side === "no"
                                          ? "debate.post.title.opponents"
                                          : "debate.post.title.official",
                                    )
                                  : t("debate.post.title.person", {
                                      name: authorName(targetPost.author),
                                    }),
                              n: String(step.position + 1),
                            })
                          : targetPost.kind === "argument"
                            ? authorName(targetPost.author)
                            : `${authorName(targetPost.author)} ${t(VERB_PAST[targetPost.kind])}`}
                      </Text>
                      {target.mode === "proof" ? (
                        <View>
                          {targetPost.quote ? (
                            <View style={styles.said}>
                              <Text style={styles.saidText}>
                                {t("debate.inbox.youSaid", {
                                  text: targetPost.quote.text,
                                })}
                              </Text>
                            </View>
                          ) : null}
                          <Text style={styles.theirWords}>{targetText}</Text>
                        </View>
                      ) : (
                        <QuoteSelector
                          text={targetText}
                          range={state.quote}
                          onChange={(range) =>
                            dispatch({ type: "quoted", quote: range })
                          }
                          onDragging={setPickingWords}
                        />
                      )}
                    </>
                  ) : thread.isError || steps.isError ? (
                    <Text style={styles.problem}>{t("debate.loadFailed")}</Text>
                  ) : (
                    <Skeleton shape="quote" />
                  )}
                </View>
                {target.mode === "response" ? (
                  <Text style={styles.quoteHelp}>
                    {t("debate.compose.dragHint")}
                  </Text>
                ) : null}
              </View>
            </View>
          ) : null}

          <View
            style={styles.threadRow}
            onLayout={(event) => {
              scrollLayout.current.draft = event.nativeEvent.layout.y;
            }}
          >
            <View style={styles.rail}>
              {viewer?.signedIn ? (
                <Face name={viewer.name} mascot={viewer.mascot} size={36} />
              ) : (
                <ProfileFace initials={null} size={36} />
              )}
              {isNew ? <View style={styles.railLine} /> : null}
            </View>
            <View
              style={styles.threadMain}
              onLayout={(event) => {
                scrollLayout.current.main = event.nativeEvent.layout.y;
              }}
            >
              {isNew ? (
                <QuestionHeading
                  writer={
                    viewer?.signedIn ? viewer.name : t("debatesTab.guest")
                  }
                  item={question}
                  onPress={
                    opened.debateId
                      ? undefined
                      : () => {
                          Keyboard.dismiss();
                          setPicking(true);
                        }
                  }
                />
              ) : null}
              {picking ? (
                <QuestionSheet
                  topics={topics.data}
                  current={picked?.key}
                  onPick={(topic) => void pick(topic)}
                  onClose={() => setPicking(false)}
                />
              ) : null}
              <View>
                {squiggles.length ? (
                  <DraftMirror text={state.body} squiggles={squiggles} />
                ) : null}
                <TextInput
                  ref={bodyRef}
                  value={state.body}
                  onChangeText={(text) =>
                    dispatch({ type: "typed", body: text })
                  }
                  placeholder={t(
                    isNew ? "debatesTab.prompt" : PLACEHOLDER[state.verb],
                  )}
                  placeholderTextColor={D.faint}
                  multiline
                  autoFocus
                  maxLength={MAX_POST_CHARS}
                  editable={!sending}
                  selectionColor={D.accent}
                  style={[
                    styles.input,
                    (isNew || problems.length > 0) && styles.inputShort,
                  ]}
                  accessibilityLabel={t(PLACEHOLDER[state.verb])}
                />
              </View>
              {isNew ? (
                <View style={styles.tools}>
                  {(
                    [
                      ["quote", "debate.compose.quoteSource"],
                      ["poll", "debate.compose.steps.title"],
                      ["map", "debate.compose.framework.title"],
                    ] as const
                  ).map(([glyph, label]) => (
                    <Pressable
                      key={glyph}
                      disabled={!debateId}
                      onPress={() => {
                        haptic.tap();
                        if (glyph === "quote")
                          return openQuoteSource(router, draftKey, debateId);
                        const next = glyph === "poll" ? "steps" : "framework";
                        setExtra(extra === next ? null : next);
                      }}
                      style={[styles.tool, !debateId && styles.toolOff]}
                      accessibilityRole="button"
                      accessibilityLabel={t(label)}
                    >
                      <Glyph name={glyph} size={24} color={D.muted} />
                    </Pressable>
                  ))}
                  {(["yes", "no"] as const).map((side) => (
                    <Pressable
                      key={side}
                      onPress={() => {
                        haptic.tap();
                        dispatch({
                          type: "sideChosen",
                          side: state.side === side ? null : side,
                        });
                      }}
                      style={[
                        styles.side,
                        state.side === side && {
                          borderColor: SIDE_COLOR[side],
                        },
                      ]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: state.side === side }}
                    >
                      <Text
                        style={[
                          styles.sideText,
                          state.side === side && { color: SIDE_COLOR[side] },
                        ]}
                      >
                        {t(`debate.compose.side.${side}`)}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
              {state.body.length > MAX_POST_CHARS - 200 ? (
                <Text style={styles.counter}>
                  {t("debate.compose.left", {
                    count: MAX_POST_CHARS - state.body.length,
                  })}
                </Text>
              ) : null}
              <View
                onLayout={({ nativeEvent: { layout } }) => {
                  scrollLayout.current.notes = layout.y;
                  scrollLayout.current.notesHeight = layout.height;
                }}
              >
                {card ? (
                  <AnswerCard
                    problem={card.problem}
                    index={card.index}
                    total={card.total}
                    answer={card.answer}
                    hasNext={!!card.next}
                    editable={!sending}
                    onType={(answer) =>
                      dispatch({ type: "answerTyped", answer })
                    }
                    onEdit={editWords}
                    onNext={() => dispatch({ type: "answerNext" })}
                    onCancel={() => dispatch({ type: "answerCancelled" })}
                  />
                ) : problems.length ? (
                  <ProblemNotes
                    open={open}
                    answered={problems.filter((p) => p.answered)}
                    onAnswer={(p) =>
                      dispatch({ type: "answerOpened", key: p.key })
                    }
                  />
                ) : null}
              </View>
            </View>
          </View>

          {source ? (
            <Animated.View
              entering={appear}
              exiting={leave}
              layout={settle}
              style={styles.source}
            >
              <Pressable
                style={{ flex: 1 }}
                onPress={() => openQuoteSource(router, draftKey, debateId)}
                accessibilityRole="button"
                accessibilityLabel={t("debate.compose.sourceA11y", {
                  label: source.preview.label,
                })}
              >
                <Text style={styles.sourceText}>“{source.preview.text}”</Text>
                <Text style={styles.sourceLabel}>
                  {source.preview.label} · {t("debate.compose.sourceChange")}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => clearEvidenceDraft(draftKey)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={t("debate.compose.sourceRemove")}
              >
                <DebateSymbol name={SYMBOL.close} size={12} color={D.muted} />
              </Pressable>
            </Animated.View>
          ) : null}

          {target.mode === "argument" && target.debateId ? (
            <>
              {extra === "steps" || state.steps.length ? (
                <StepsSection
                  steps={state.steps}
                  debateId={target.debateId}
                  onAdd={(s) => dispatch({ type: "stepAdded", step: s })}
                  onRemove={(index) => dispatch({ type: "stepRemoved", index })}
                />
              ) : null}
              {extra === "framework" || state.framework ? (
                <FrameworkChoice
                  debateId={target.debateId}
                  framework={state.framework}
                  onChange={(framework) => {
                    haptic.tap();
                    dispatch({ type: "frameworkChosen", framework });
                  }}
                />
              ) : null}
            </>
          ) : null}

          {sending ? (
            <PostingLog
              quoting={target.mode !== "argument"}
              checking={isCheckedKind(state.verb)}
              sourced={source != null}
            />
          ) : null}
        </ScrollView>
        {/* Words scrolled under the toolbar fade out instead of being cut
          mid-line by its edge. */}
        <LinearGradient
          pointerEvents="none"
          colors={["rgba(18,18,19,0)", D.sheet]}
          style={styles.bodyFade}
        />
      </View>

      {suggestionStep && suggestionStep.id !== stepId ? (
        <Animated.View
          entering={appear}
          exiting={leave}
          style={styles.suggestion}
          accessibilityLiveRegion="polite"
        >
          <View style={{ flex: 1, gap: 8 }}>
            <Text style={styles.suggestText}>
              <Text style={styles.suggestLead}>
                {t("debate.compose.suggests")}{" "}
              </Text>
              {t("debate.compose.betterStep", {
                n: String(suggestionStep.position + 1),
              })}
            </Text>
            <Pill
              label={t("debate.compose.moveToStep", {
                n: String(suggestionStep.position + 1),
              })}
              onPress={() => moveToStep(suggestionStep.id)}
            />
          </View>
          <Pressable
            onPress={() => dispatch({ type: "suggestionClosed" })}
            style={styles.close}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t("debate.compose.closeSuggestion")}
          >
            <DebateSymbol
              name={SYMBOL.close}
              size={12}
              color={D.muted}
              weight="semibold"
            />
          </Pressable>
        </Animated.View>
      ) : null}

      {failed ? (
        <Animated.View
          entering={appear}
          style={styles.failed}
          accessibilityLiveRegion="assertive"
        >
          <DebateSymbol name={SYMBOL.error} size={14} color={D.owed} />
          <Text style={styles.failedText}>
            {t(problemCopy(failed, offline))}
          </Text>
        </Animated.View>
      ) : null}

      <View
        style={[
          styles.toolbar,
          { paddingBottom: 8 + (Platform.OS === "ios" ? 0 : insets.bottom) },
        ]}
      >
        {isNew ? (
          <View style={styles.send}>{postButton}</View>
        ) : pickingVerb && target.mode === "response" ? (
          <Animated.View entering={appear} style={styles.verbs}>
            {RESPONSE_VERBS.map((v) => (
              <Pill
                key={v}
                label={t(VERB_NAME[v])}
                dot={v}
                tone={v === state.verb ? "live" : "plain"}
                symbol={
                  viewer?.signedIn &&
                  !viewer.checkPassedAt &&
                  GATED_KINDS.has(v)
                    ? SYMBOL.lock
                    : undefined
                }
                onPress={() => chooseVerb(v)}
                style={styles.verb}
              />
            ))}
          </Animated.View>
        ) : (
          <>
            {target.mode === "response" &&
            state.verb !== "proof" &&
            state.verb !== "argument" ? (
              <Pill
                label={t(VERB_NAME[state.verb])}
                dot={state.verb}
                trailing={
                  <DebateSymbol
                    name="chevron.up.chevron.down"
                    size={11}
                    color={D.secondary}
                  />
                }
                accessibilityLabel={t("debate.compose.kindA11y", {
                  verb: t(VERB_NAME[state.verb]),
                })}
                onPress={() => {
                  haptic.tap();
                  setPickingVerb(true);
                }}
              />
            ) : null}
            <Pill
              label={t("debate.compose.quoteSource")}
              symbol={SYMBOL.source}
              onPress={() => openQuoteSource(router, draftKey, debateId)}
            />
          </>
        )}
      </View>
    </Animated.View>
  );
}

function DraftMirror({
  text,
  squiggles,
}: {
  text: string;
  squiggles: Squiggle[];
}) {
  const { onTextLayout, overlay } = useSquiggles(
    text,
    squiggles,
    styles.inputText,
  );
  return (
    <View style={styles.mirror} pointerEvents="none">
      <Text
        style={[styles.inputText, styles.mirrorText]}
        onTextLayout={onTextLayout}
        accessible={false}
      >
        {text}
      </Text>
      {overlay}
    </View>
  );
}

function openQuoteSource(
  router: ReturnType<typeof useRouter>,
  draftKey: string,
  debateId: string,
) {
  haptic.tap();
  router.push({ pathname: QUOTE_SOURCE_ROUTE, params: { draftKey, debateId } });
}

function StepsSection({
  steps,
  debateId,
  onAdd,
  onRemove,
}: {
  steps: Parameters<typeof StepEditor>[0]["existing"];
  debateId: string;
  onAdd: Parameters<typeof StepEditor>[0]["onAdd"];
  onRemove: (index: number) => void;
}) {
  const { t } = useAppTranslation();
  const [editing, setEditing] = useState(false);
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{t("debate.compose.steps.title")}</Text>
      <Text style={styles.sectionHint}>{t("debate.compose.steps.hint")}</Text>
      {steps.map((s, i) => (
        <Animated.View
          key={i}
          entering={appear}
          exiting={leave}
          layout={settle}
          style={styles.stepRow}
        >
          <StepNumber label={String(i + 1)} size={24} />
          <View style={{ flex: 1 }}>
            <Text style={styles.stepText}>
              {s.type === "text" ? s.text : s.question}
            </Text>
            {s.type === "debate" ? (
              <Text style={styles.sectionHint}>
                {t("debate.steps.why", { reason: s.reason })}
              </Text>
            ) : null}
          </View>
          <Pressable
            onPress={() => onRemove(i)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t("debate.compose.steps.remove", {
              n: String(i + 1),
            })}
          >
            <DebateSymbol name={SYMBOL.close} size={12} color={D.muted} />
          </Pressable>
        </Animated.View>
      ))}
      {editing ? (
        <StepEditor
          existing={steps}
          debateId={debateId}
          onAdd={(s) => {
            haptic.tap();
            onAdd(s);
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      ) : steps.length < 6 ? (
        <Pill
          label={t("debate.compose.steps.add")}
          symbol="plus"
          onPress={() => {
            haptic.tap();
            setEditing(true);
          }}
          style={{ marginTop: 8 }}
        />
      ) : null}
    </View>
  );
}

function FrameworkChoice({
  debateId,
  framework,
  onChange,
}: {
  debateId: string;
  framework: Framework | null;
  onChange: (framework: Framework | null) => void;
}) {
  const { t } = useAppTranslation();
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>
        {t("debate.compose.framework.title")}
      </Text>
      <Text style={styles.sectionHint}>
        {t("debate.compose.framework.hint")}
      </Text>
      <View style={styles.chips}>
        {FRAMEWORKS.map((f) => (
          <Pill
            key={f}
            label={t(FRAMEWORK_NAME[f])}
            selected={framework === f}
            onPress={() => onChange(framework === f ? null : f)}
          />
        ))}
        <MissingOptionRow list="framework" targetId={debateId} variant="chip" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: D.sheet },
  top: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: M,
    paddingTop: 14,
    paddingBottom: 12,
  },
  topSide: { minWidth: 90 },
  cancel: { color: D.text, fontSize: 16 },
  title: {
    flex: 1,
    textAlign: "center",
    color: D.text,
    fontSize: 16,
    fontWeight: "600",
  },
  post: {
    minWidth: 64,
    height: 34,
    paddingHorizontal: 16,
    borderRadius: 17,
    backgroundColor: D.text,
    alignItems: "center",
    justifyContent: "center",
  },
  postOff: { opacity: 0.35 },
  postBlocked: {
    backgroundColor: "#262628",
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "#48484C",
  },
  postBlockedText: { color: "#7C7C82", fontSize: 15, fontWeight: "600" },
  postLeft: { color: "#C0904A" },
  postText: { color: "#000", fontSize: 15, fontWeight: "700" },
  hair: { height: StyleSheet.hairlineWidth, backgroundColor: D.hair },
  threadRow: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 14,
  },
  rail: { width: 36, alignItems: "center" },
  railLine: {
    flex: 1,
    width: 2,
    borderRadius: 1,
    backgroundColor: D.thread,
    marginTop: 6,
    marginBottom: -14,
  },
  threadMain: { flex: 1, minWidth: 0 },
  quoteCard: {
    padding: 14,
    borderRadius: 14,
    backgroundColor: D.card,
  },
  quoteWho: {
    color: D.name,
    fontSize: 15,
    fontWeight: "600",
    marginBottom: 10,
  },
  quoteHelp: {
    color: D.soft,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 8,
    marginBottom: 4,
  },
  said: {
    borderLeftWidth: 2,
    borderLeftColor: "#48484A",
    paddingLeft: 10,
    marginBottom: 8,
  },
  saidText: { color: D.muted, fontSize: 14, lineHeight: 20 },
  theirWords: { color: D.text, fontSize: 15, lineHeight: 21 },
  problem: { color: D.muted, fontSize: 14 },
  inputText: { color: D.text, fontSize: 16, lineHeight: 22 },
  input: {
    minHeight: 120,
    marginTop: 6,
    // iOS gives a multiline input this top padding unless it is set; set, the
    // squiggle layer behind it can match.
    paddingTop: INPUT_PAD_TOP,
    color: D.text,
    fontSize: 16,
    lineHeight: 22,
    textAlignVertical: "top",
  },
  inputShort: { minHeight: 44 },
  mirror: {
    position: "absolute",
    top: 6 + INPUT_PAD_TOP,
    left: 0,
    right: 0,
  },
  mirrorText: { color: "transparent" },
  counter: {
    color: D.muted,
    fontSize: 12,
    marginHorizontal: M,
    textAlign: "right",
  },
  source: {
    flexDirection: "row",
    gap: 10,
    marginHorizontal: M,
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: D.card,
  },
  sourceText: { color: D.text, fontSize: 14, lineHeight: 20 },
  sourceLabel: { color: D.muted, fontSize: 13, marginTop: 4 },
  section: { marginHorizontal: M, marginTop: 20 },
  sectionTitle: { color: D.text, fontSize: 15, fontWeight: "600" },
  sectionHint: { color: D.muted, fontSize: 13, lineHeight: 18, marginTop: 2 },
  stepRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: "flex-start",
    marginTop: 10,
  },
  stepText: { color: D.text, fontSize: 15, lineHeight: 21 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  suggestion: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: M,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: D.hair,
    backgroundColor: D.sheet,
  },
  suggestText: { color: D.text, fontSize: 14, lineHeight: 20 },
  suggestLead: { color: D.muted },
  close: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: D.button,
    alignItems: "center",
    justifyContent: "center",
  },
  failed: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: M,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: D.hair,
  },
  failedText: { flex: 1, color: D.text, fontSize: 14 },
  body: { flex: 1 },
  bodyFade: { position: "absolute", left: 0, right: 0, bottom: 0, height: 24 },
  toolbar: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingHorizontal: M,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: D.hair,
    backgroundColor: D.sheet,
  },
  verbs: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  // Two equal columns, so the four reply kinds read as one set of choices.
  verb: { flexBasis: "45%", flexGrow: 1, alignSelf: "stretch" },
  tools: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 10,
  },
  tool: { width: 40, height: 40, justifyContent: "center" },
  toolOff: { opacity: 0.4 },
  side: {
    minHeight: 32,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: D.hair,
  },
  sideText: { color: D.muted, fontSize: 14, fontWeight: "600" },
  send: { flex: 1, alignItems: "flex-end" },
});
