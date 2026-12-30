import type { ReactNode } from "react";
import type {
  EntryAnimationsValues,
  ExitAnimationsValues,
  LayoutAnimation,
  SharedValue,
} from "react-native-reanimated";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  LayoutAnimationConfig,
  ReduceMotion,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useNetworkState } from "expo-network";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import type { Direction, FlowEvent, FlowState, Lesson, Step } from "./flow";
import type { Problem, ShownProblem } from "./problem";
import { useRequireSignIn } from "~/components/account/SignInRequest";
import { D, DURATION } from "~/components/debate/kit";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { trpc, trpcClient } from "~/utils/api";
import { authClient } from "~/utils/auth";
import {
  answeredCount,
  canContinue,
  flowReducer,
  initialFlow,
  isAnswered,
  isSaving,
  lessonIdsFor,
  needsSending,
  nextIndex,
  nextSave,
  retryDelay,
} from "./flow";
import { IntroBody } from "./IntroStep";
import { FrameworksList, LessonBody, LessonReading } from "./LessonStep";
import { NotesBody } from "./NotesStep";
import { Button, Header, Kicker, ProgressBar, s, SIDE_MARGIN } from "./parts";
import { PROBLEM_COPY, PROBLEM_RETRYABLE, problemOf } from "./problem";
import { QuestionBody } from "./QuestionStep";
import { NoSkips, SkipsLeft } from "./Skips";
import { ProblemBanner, ProblemBody, WaitingBody } from "./StateViews";
import { useUnsentAnswers } from "./useUnsentAnswers";
import {
  jump,
  NotYetBody,
  PASS_CLEAR_MS,
  PassedBody,
  passFooterIn,
} from "./VerdictStep";

/**
 * A full-width slide on the kit's EASE_OUT covers 95% of its travel in the
 * first 110 ms and reads as a snap. A cubic ease-out over 320 ms covers it
 * in about 200 ms and settles by 240 ms.
 */
const SLIDE_MS = 320;
const SLIDE_EASE = Easing.bezier(0.33, 1, 0.68, 1);
const CONTENT_TOP = 18;

/**
 * How the content changes: steps slide; a verdict replaces the screen it was
 * waited for on in place, and a pass leaves the entrance to its own rows.
 */
type Change = "slide" | "fade" | "celebrate";

function changeTo(step: Step): Change {
  if (step.kind === "passed") return "celebrate";
  return step.kind === "notYet" ? "fade" : "slide";
}

/**
 * The reducer behind a ref, so the slide direction and kind of change are
 * written to the UI thread before React commits the step that leaves.
 */
function useFlow() {
  const [state, setState] = useState<FlowState>(initialFlow);
  const current = useRef(state);
  const direction = useSharedValue<Direction>(1);
  const change = useSharedValue<Change>("slide");
  const send = useCallback(
    (event: FlowEvent) => {
      const previous = current.current;
      const next = flowReducer(previous, event);
      if (next === previous) return;
      if (next.step !== previous.step) {
        direction.set(next.direction);
        change.set(changeTo(next.step));
      }
      current.current = next;
      setState(next);
    },
    [direction, change],
  );
  return { state, send, direction, change };
}

function useSlide(
  direction: SharedValue<Direction>,
  change: SharedValue<Change>,
  reduce: boolean,
) {
  return useMemo(() => {
    const slide = {
      duration: SLIDE_MS,
      easing: SLIDE_EASE,
      reduceMotion: ReduceMotion.Never,
    };
    const fade = { duration: DURATION.enter, reduceMotion: ReduceMotion.Never };
    const quick = {
      duration: PASS_CLEAR_MS,
      reduceMotion: ReduceMotion.Never,
    };
    const entering = (values: EntryAnimationsValues): LayoutAnimation => {
      "worklet";
      if (change.value === "celebrate" && !reduce) {
        return {
          initialValues: { opacity: 1 },
          animations: { opacity: withTiming(1, { duration: 0 }) },
        };
      }
      if (reduce || change.value === "fade") {
        return {
          initialValues: { opacity: 0 },
          animations: { opacity: withTiming(1, fade) },
        };
      }
      return {
        initialValues: {
          transform: [{ translateX: direction.value * values.windowWidth }],
        },
        animations: { transform: [{ translateX: withTiming(0, slide) }] },
      };
    };
    const exiting = (values: ExitAnimationsValues): LayoutAnimation => {
      "worklet";
      if (reduce || change.value !== "slide") {
        return {
          initialValues: { opacity: 1 },
          animations: {
            opacity: withTiming(0, change.value === "slide" ? fade : quick),
          },
        };
      }
      return {
        initialValues: { transform: [{ translateX: 0 }] },
        animations: {
          transform: [
            {
              translateX: withTiming(
                -direction.value * values.windowWidth,
                slide,
              ),
            },
          ],
        },
      };
    };
    return { entering, exiting };
  }, [direction, change, reduce]);
}

const footerOut = FadeOut.duration(PASS_CLEAR_MS).reduceMotion(
  ReduceMotion.Never,
);
const footerIn = FadeIn.delay(PASS_CLEAR_MS)
  .duration(DURATION.enter)
  .reduceMotion(ReduceMotion.Never);

interface StepView {
  title?: string;
  close: boolean;
  back?: () => void;
  progress?: ReactNode;
  body: ReactNode;
  footer?: ReactNode;
  /** Sit the body in the optical middle of the screen. */
  centered?: boolean;
}

/** Where the person came from, which the last button returns to. */
export type CheckOrigin =
  | { kind: "elsewhere" }
  | { kind: "debate" }
  | { kind: "post"; author: string };

/** Lessons are read-only, so only a missing connection is worth naming. */
function lessonsProblem(problem: Problem): ShownProblem {
  return problem === "offline" || problem === "unreachable"
    ? problem
    : "unknown";
}

export function SkillsCheckFlow({
  origin,
  onClose,
}: {
  origin: CheckOrigin;
  onClose: () => void;
}) {
  const { t, language } = useAppTranslation();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const network = useNetworkState();
  const offline =
    network.isConnected === false || network.isInternetReachable === false;
  const offlineNow = useRef(offline);
  useEffect(() => {
    offlineNow.current = offline;
  }, [offline]);
  const requireSignIn = useRequireSignIn();
  const { data: session } = authClient.useSession();
  const signedIn = Boolean(session?.user);
  const queryClient = useQueryClient();

  const lessonsQuery = useQuery(
    trpc.skillsCheck.lessons.queryOptions({ language }),
  );
  const status = useQuery({
    ...trpc.skillsCheck.status.queryOptions(),
    enabled: signedIn,
  });
  const lessons = lessonsQuery.data ?? null;

  const { state, send, direction, change } = useFlow();
  useUnsentAnswers(state, send);
  const [passSkipped, setPassSkipped] = useState(false);
  const { step, sitting } = state;
  const slide = useSlide(direction, change, reduce);
  const scroll = useRef<ScrollView>(null);
  const questionY = useRef(0);

  // The keyboard shrinks the screen from below; bring the whole answer field,
  // bottom border included, back above the buttons.
  const writing =
    step.kind === "question" &&
    sitting?.questions[step.index]?.type === "written";
  useEffect(() => {
    if (!writing) return;
    const shown = Keyboard.addListener("keyboardDidShow", () =>
      scroll.current?.scrollToEnd({ animated: !reduce }),
    );
    return () => shown.remove();
  }, [writing, reduce]);

  const lessonAnswers = useRef<Promise<void>[]>([]);
  const refreshStatus = useCallback(
    () =>
      queryClient.invalidateQueries({
        queryKey: trpc.skillsCheck.status.queryKey(),
      }),
    [queryClient],
  );

  useEffect(() => {
    if (step.kind !== "starting") return;
    let live = true;
    // A lesson answer still in flight would make this start count as a skip.
    Promise.allSettled(lessonAnswers.current)
      .then(() =>
        trpcClient.skillsCheck.start.mutate({ mode: step.mode, language }),
      )
      .then(
        (loaded) => {
          if (!live) return;
          send({ type: "sittingLoaded", sitting: loaded });
          void refreshStatus();
        },
        (error: unknown) => {
          if (!live) return;
          const problem = problemOf(error, offlineNow.current);
          if (problem === "no_skips") void refreshStatus();
          send({ type: "requestFailed", problem });
        },
      );
    return () => {
      live = false;
    };
  }, [step, language, send, refreshStatus]);

  const attemptId = sitting?.attemptId;

  // Picked choices save one at a time behind the person's back, retrying
  // with a growing wait, and holding while the device is offline.
  const save = nextSave(state);
  const saveQuestion = save?.questionId;
  const saveChoice = save?.choiceId;
  const saveTries = save?.tries ?? 0;
  useEffect(() => {
    if (!saveQuestion || !saveChoice || !attemptId || offline) return;
    const timer = setTimeout(() => {
      trpcClient.skillsCheck.answer
        .mutate({
          attemptId,
          questionId: saveQuestion,
          choiceId: saveChoice,
          language,
        })
        .then(
          () =>
            send({
              type: "choiceSaved",
              questionId: saveQuestion,
              choiceId: saveChoice,
            }),
          (error: unknown) =>
            send({
              type: "choiceFailed",
              questionId: saveQuestion,
              choiceId: saveChoice,
              tries: saveTries,
              problem: problemOf(error, offlineNow.current),
            }),
        );
    }, retryDelay(saveTries));
    return () => clearTimeout(timer);
  }, [saveQuestion, saveChoice, saveTries, attemptId, offline, language, send]);

  const saving = isSaving(state);
  useEffect(() => {
    if (step.kind !== "finishing" || !attemptId || saving) return;
    let live = true;
    trpcClient.skillsCheck.finish.mutate({ attemptId, language }).then(
      (verdict) => {
        void refreshStatus();
        // A pass unlocks verbs on every debate screen the viewer has open.
        if (verdict.passed) {
          void queryClient.invalidateQueries({
            queryKey: trpc.debate.pathKey(),
          });
        }
        if (live) send({ type: "finished", verdict });
      },
      (error: unknown) => {
        if (live) {
          send({
            type: "requestFailed",
            problem: problemOf(error, offlineNow.current),
          });
        }
      },
    );
    return () => {
      live = false;
    };
  }, [step, attemptId, saving, language, send, refreshStatus, queryClient]);

  const submit = useCallback(async () => {
    if (step.kind !== "question" || !sitting || state.sending) return;
    const question = sitting.questions[step.index];
    if (!question) return;
    if (!needsSending(state, question)) {
      send({ type: "next" });
      return;
    }
    if (question.type === "choice") {
      send({ type: "queue", questionId: question.id });
      return;
    }
    const draft = state.drafts[question.id] ?? {};
    send({ type: "sending" });
    try {
      const result = await trpcClient.skillsCheck.answer.mutate({
        attemptId: sitting.attemptId,
        questionId: question.id,
        language,
        text: draft.text?.trim(),
        ...(draft.framework ? { framework: draft.framework } : {}),
      });
      send({
        type: "saved",
        questionId: question.id,
        ...(result.notes ? { notes: result.notes } : {}),
      });
      if (result.notes) void refreshStatus();
    } catch (error) {
      send({
        type: "answerFailed",
        problem: problemOf(error, offlineNow.current),
      });
    }
  }, [step, sitting, state, send, language, refreshStatus]);

  // Keeps the offline message's promise to try again once back online.
  const submitNow = useRef(submit);
  useEffect(() => {
    submitNow.current = submit;
  }, [submit]);
  const failedOffline =
    (step.kind === "failed" && step.problem === "offline") ||
    state.problem === "offline";
  useEffect(() => {
    if (offline || !failedOffline) return;
    if (step.kind === "failed") send({ type: "retry" });
    else void submitNow.current();
  }, [offline, failedOffline, step.kind, send]);

  // The server counts a lesson once its practice question is answered.
  const recordLesson = (lessonId: string, optionId: string) => {
    if (!signedIn) return;
    const answer = trpcClient.skillsCheck.answerLesson
      .mutate({ lessonId, optionId })
      .then(
        () => void refreshStatus(),
        () => undefined,
      );
    lessonAnswers.current.push(answer);
  };

  const guarded = (event: FlowEvent) =>
    requireSignIn(t("skillsCheck.lock.signIn"), () => send(event));

  const lessonById = (id: string) => lessons?.find((l) => l.id === id);
  const skillTitle = (skill: string) => lessonById(skill)?.title ?? "";

  const total = sitting?.questions.length ?? 0;
  const answered = answeredCount(state);
  const checkProgress = (
    <ProgressBar
      value={total ? answered / total : 0}
      now={answered}
      max={total}
      label={t("skillsCheck.question.progress", { answered, total })}
    />
  );

  const viewOf = (step: Step): StepView => {
    switch (step.kind) {
      case "intro": {
        const resume = status.data?.attemptInProgress;
        if (lessonsQuery.isError) {
          return {
            close: true,
            body: (
              <ProblemBody
                problem={lessonsProblem(problemOf(lessonsQuery.error, offline))}
              />
            ),
            footer: (
              <Button
                label={t("skillsCheck.retry")}
                onPress={() => void lessonsQuery.refetch()}
                busy={lessonsQuery.isFetching}
              />
            ),
          };
        }
        const skips = status.data?.skips;
        const noSkips = !resume && skips?.left === 0;
        // Lessons pick up after the last one answered, until all are done.
        const lessonIds = lessons ? lessonIdsFor(lessons) : [];
        const done = new Set(status.data?.lessonsDone ?? []);
        const doneCount = lessonIds.filter((id) => done.has(id)).length;
        const nextLesson = lessonIds.findIndex((id) => !done.has(id));
        const partway =
          !resume && doneCount > 0 && nextLesson >= 0 ? nextLesson : null;
        const continueLessons = () =>
          partway !== null &&
          send({ type: "learn", lessonIds, then: "full", from: partway });
        const learnAll = () =>
          lessons &&
          send({
            type: "learn",
            lessonIds: lessonIdsFor(lessons),
            then: "full",
          });
        return {
          close: true,
          body: (
            <>
              <IntroBody lessons={lessons} />
              {noSkips && lessons ? (
                <View style={{ marginTop: 28 }}>
                  <NoSkips
                    skips={skips}
                    lessons={lessons}
                    onStart={(lessonId) =>
                      guarded({
                        type: "learn",
                        lessonIds: [lessonId],
                        then: "full",
                      })
                    }
                  />
                </View>
              ) : null}
              {status.data?.gradingAvailable === false ? (
                <Text style={[s.small, { marginTop: 12 }]}>
                  {t(PROBLEM_COPY.grading_unavailable)}
                </Text>
              ) : null}
            </>
          ),
          footer: resume ? (
            <>
              <Text style={[s.small, { textAlign: "center", marginBottom: 6 }]}>
                {t("skillsCheck.intro.left", { count: resume.remaining })}
              </Text>
              <Button
                tone="accent"
                label={t("skillsCheck.intro.resume")}
                onPress={() => guarded({ type: "start", mode: "full" })}
              />
              <Button
                tone="secondary"
                label={t("skillsCheck.intro.review")}
                disabled={!lessons}
                onPress={learnAll}
              />
            </>
          ) : partway !== null ? (
            <>
              <Text style={[s.small, { textAlign: "center", marginBottom: 6 }]}>
                {t("skillsCheck.intro.lessonsDone", {
                  done: doneCount,
                  total: lessonIds.length,
                })}
              </Text>
              <Button
                tone="accent"
                label={t("skillsCheck.intro.continue")}
                onPress={continueLessons}
              />
              <Button
                tone="secondary"
                label={t("skillsCheck.intro.startOver")}
                onPress={learnAll}
              />
              {noSkips ? null : (
                <>
                  <Button
                    tone="secondary"
                    label={t("skillsCheck.intro.skip")}
                    onPress={() => guarded({ type: "start", mode: "full" })}
                  />
                  {skips ? <SkipsLeft left={skips.left} /> : null}
                </>
              )}
            </>
          ) : (
            <>
              <Button
                tone="accent"
                label={t("skillsCheck.intro.start")}
                disabled={!lessons}
                onPress={learnAll}
              />
              {noSkips ? null : (
                <>
                  <Button
                    tone="secondary"
                    label={t("skillsCheck.intro.skip")}
                    onPress={() => guarded({ type: "start", mode: "full" })}
                  />
                  {skips ? <SkipsLeft left={skips.left} /> : null}
                </>
              )}
            </>
          ),
        };
      }
      case "lesson": {
        const lesson = lessonById(step.lessonIds[step.index] ?? "");
        if (!lesson) return { close: true, body: null };
        const nextLesson = lessonById(step.lessonIds[step.index + 1] ?? "");
        const last = !nextLesson;
        // A lesson with a list would push its question below the fold, so
        // the list gets a screen of its own.
        const twoScreens =
          Boolean(lesson.frameworks ?? lesson.kinds) ||
          lesson.teaching.length > 3;
        const reading = twoScreens && !step.practising;
        const progress =
          step.lessonIds.length > 1 ? (
            <ProgressBar
              value={(step.index + 1) / step.lessonIds.length}
              now={step.index + 1}
              max={step.lessonIds.length}
              label={t("skillsCheck.lesson.progress", {
                current: step.index + 1,
                total: step.lessonIds.length,
              })}
            />
          ) : undefined;
        if (reading) {
          return {
            title: lesson.title,
            close: true,
            progress,
            body: <LessonReading lesson={lesson} />,
            footer: (
              <Button
                label={t("skillsCheck.lesson.practise")}
                onPress={() => send({ type: "practise" })}
              />
            ),
          };
        }
        return {
          title: lesson.title,
          close: true,
          back: twoScreens ? () => send({ type: "reread" }) : undefined,
          progress,
          body: (
            <LessonBody
              lesson={lesson}
              practiceOnly={twoScreens}
              pick={step.pick}
              checked={step.checked}
              onPick={(optionId) => send({ type: "pickPractice", optionId })}
              onQuestionLayout={(y) => {
                questionY.current = y;
              }}
            />
          ),
          footer: !step.checked ? (
            step.pick === null ? (
              // Nothing to check yet: the button points at the question,
              // which a long lesson can push below the fold.
              <Button
                label={t("skillsCheck.lesson.pick")}
                dimmed
                accessibilityHint={t("skillsCheck.lesson.pickHint")}
                onPress={() =>
                  scroll.current?.scrollTo({
                    y: Math.max(questionY.current + CONTENT_TOP - 12, 0),
                    animated: !reduce,
                  })
                }
              />
            ) : (
              <Button
                label={t("skillsCheck.lesson.check")}
                onPress={() => {
                  send({ type: "checkPractice" });
                  recordLesson(lesson.id, step.pick ?? "");
                }}
              />
            )
          ) : (
            <Button
              label={t(
                last
                  ? "skillsCheck.lesson.toCheck"
                  : nextLesson.skill === lesson.skill
                    ? "skillsCheck.lesson.next"
                    : "skillsCheck.lesson.nextSkill",
              )}
              onPress={() =>
                last
                  ? guarded({ type: "nextLesson" })
                  : send({ type: "nextLesson" })
              }
            />
          ),
        };
      }
      case "starting":
        return {
          title: t("skillsCheck.title"),
          close: true,
          body: <WaitingBody label={t("skillsCheck.starting")} />,
        };
      case "question": {
        const question = sitting?.questions[step.index];
        if (!sitting || !question) return { close: true, body: null };
        const others = sitting.questions.every(
          (q, i) => i === step.index || isAnswered(state, q),
        );
        const written = question.type === "written";
        const problem = state.problem;
        const needsGrading =
          written &&
          needsSending(state, question) &&
          status.data?.gradingLeft === 0;
        const hasNotes = written && question.id in state.notes;
        return {
          title: t("skillsCheck.title"),
          close: true,
          back:
            step.index > 0 && !state.sending
              ? () => send({ type: "back" })
              : undefined,
          progress: checkProgress,
          body: (
            <QuestionBody
              question={question}
              draft={state.drafts[question.id]}
              skillTitle={skillTitle(question.skill)}
              locked={state.sending}
              onPick={(choiceId) =>
                send({ type: "pick", questionId: question.id, choiceId })
              }
              onWrite={(text) =>
                send({ type: "write", questionId: question.id, text })
              }
              onFrame={(framework) =>
                send({ type: "frame", questionId: question.id, framework })
              }
              onRefresher={() => send({ type: "openRefresher" })}
              onGrow={() => scroll.current?.scrollToEnd({ animated: !reduce })}
            />
          ),
          footer: (
            <>
              {problem ? <ProblemBanner problem={problem} /> : null}
              {needsGrading && !problem ? (
                <ProblemBanner problem="grading_limit" />
              ) : null}
              <Button
                label={t(
                  others && !written
                    ? "skillsCheck.question.finish"
                    : "skillsCheck.question.next",
                )}
                busy={state.sending}
                busyLabel={t("skillsCheck.question.grading")}
                disabled={
                  !canContinue(state, question) ||
                  needsGrading ||
                  (problem !== null && !PROBLEM_RETRYABLE[problem])
                }
                onPress={() => void submit()}
              />
              {hasNotes && !needsSending(state, question) ? (
                <Button
                  tone="secondary"
                  label={t("skillsCheck.question.seeNotes")}
                  onPress={() => send({ type: "showNotes" })}
                />
              ) : null}
              {needsGrading ||
              (problem &&
                problem !== "offline" &&
                problem !== "unreachable") ? (
                <Button
                  tone="secondary"
                  label={t("skillsCheck.comeBack")}
                  onPress={onClose}
                />
              ) : null}
            </>
          ),
        };
      }
      case "notes": {
        const question = sitting?.questions[step.index];
        if (!question) return { close: false, body: null };
        const holds = step.notes.holdsTogether.ok;
        const finishing = nextIndex(state, step.index) === null;
        return {
          title: t("skillsCheck.notes.title"),
          close: true,
          progress: checkProgress,
          body: (
            <NotesBody
              notes={step.notes}
              question={question}
              answer={state.saved[question.id]?.text ?? ""}
            />
          ),
          footer: holds ? (
            <Button
              label={t(
                finishing
                  ? "skillsCheck.question.finish"
                  : "skillsCheck.question.next",
              )}
              onPress={() => send({ type: "next" })}
            />
          ) : (
            <>
              <Button
                label={t("skillsCheck.notes.tryAgain")}
                onPress={() => send({ type: "rewrite" })}
              />
              <Button
                tone="secondary"
                label={t("skillsCheck.notes.keep")}
                onPress={() => send({ type: "next" })}
              />
            </>
          ),
        };
      }
      case "refresher": {
        const lesson = lessons?.find((l) => l.frameworks);
        return {
          title: lesson?.title,
          close: true,
          body: lesson ? <RefresherBody lesson={lesson} /> : null,
          footer: (
            <Button
              label={t("skillsCheck.refresher.back")}
              onPress={() => send({ type: "closeRefresher" })}
            />
          ),
        };
      }
      case "finishing": {
        if (!step.from) {
          return {
            title: t("skillsCheck.title"),
            close: false,
            body: <WaitingBody label={t("skillsCheck.finishing")} />,
          };
        }
        // The screen Finish was pressed on stays, frozen, until the verdict.
        const under = viewOf(step.from);
        return {
          title: under.title,
          close: false,
          progress: under.progress,
          body: <View pointerEvents="none">{under.body}</View>,
          footer: (
            <>
              {offline ? <ProblemBanner problem="offline" /> : null}
              <Button
                label={t("skillsCheck.question.finish")}
                busy
                busyLabel={t("skillsCheck.finishing")}
                onPress={() => undefined}
              />
            </>
          ),
        };
      }
      case "passed":
        return {
          close: false,
          centered: true,
          body: <PassedBody skipped={passSkipped} />,
          footer: (
            <Button
              tone="accent"
              label={
                origin.kind === "post"
                  ? t("skillsCheck.passed.backToPost", { name: origin.author })
                  : t(
                      origin.kind === "debate"
                        ? "skillsCheck.passed.back"
                        : "skillsCheck.passed.done",
                    )
              }
              onPress={onClose}
            />
          ),
        };
      case "notYet": {
        return {
          close: true,
          // With no missed question to explain, the verdict is two lines;
          // centre it like the pass instead of leaving the screen empty.
          centered: !step.missed,
          body: (
            <NotYetBody
              skill={step.skill}
              skillsPassed={step.skillsPassed}
              {...(step.missed ? { missed: step.missed } : {})}
            />
          ),
          footer: (
            <Button
              label={t("skillsCheck.notYet.practice")}
              disabled={!lessons}
              onPress={() =>
                lessons &&
                send({
                  type: "learn",
                  lessonIds: lessonIdsFor(lessons, step.skill),
                  then: "retry",
                })
              }
            />
          ),
        };
      }
      case "failed":
        return {
          title: t("skillsCheck.title"),
          close: true,
          body: <ProblemBody problem={step.problem} />,
          footer: (
            <>
              {PROBLEM_RETRYABLE[step.problem] ? (
                <Button
                  label={t("skillsCheck.retry")}
                  onPress={() => send({ type: "retry" })}
                />
              ) : null}
              <Button
                tone={PROBLEM_RETRYABLE[step.problem] ? "secondary" : "white"}
                label={t("skillsCheck.comeBack")}
                onPress={onClose}
              />
            </>
          ),
        };
    }
  };
  const view = viewOf(step);

  const shown = step.kind === "finishing" && step.from ? step.from : step;
  const stepKey =
    "index" in shown
      ? `${shown.kind}:${shown.index}${"practising" in shown && shown.practising ? ":practice" : ""}`
      : shown.kind;
  // The buttons stay put while steps slide under them; a verdict replaces
  // them, so they cross-fade with the rest of the screen.
  const footerKey =
    step.kind === "passed"
      ? passSkipped
        ? "passed:skipped"
        : "passed"
      : step.kind === "notYet"
        ? step.kind
        : "flow";
  const answering =
    shown.kind === "question" &&
    sitting?.questions[shown.index]?.type === "written";

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Header
          title={view.title}
          closeLabel={t("skillsCheck.close")}
          closeHint={sitting ? t("skillsCheck.closeHint") : undefined}
          {...(view.close ? { onClose } : {})}
          {...(view.back
            ? { onBack: view.back, backLabel: t("skillsCheck.back") }
            : {})}
        />
        {view.progress}
        <View style={styles.stage}>
          <LayoutAnimationConfig skipEntering>
            <Animated.View
              key={stepKey}
              entering={slide.entering}
              exiting={slide.exiting}
              style={StyleSheet.absoluteFill}
            >
              <ScrollView
                ref={scroll}
                contentContainerStyle={[
                  styles.content,
                  view.centered && styles.centered,
                ]}
                onTouchStart={
                  step.kind === "passed"
                    ? () => setPassSkipped(true)
                    : undefined
                }
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode={answering ? "interactive" : "none"}
              >
                {view.body}
              </ScrollView>
            </Animated.View>
          </LayoutAnimationConfig>
          <LinearGradient
            pointerEvents="none"
            colors={[D.bg, "rgba(0,0,0,0)"]}
            style={styles.fadeTop}
          />
          {view.footer ? (
            <LinearGradient
              pointerEvents="none"
              colors={["rgba(0,0,0,0)", D.bg]}
              style={styles.fade}
            />
          ) : null}
        </View>
        <LayoutAnimationConfig skipEntering>
          {view.footer ? (
            <Animated.View
              key={footerKey}
              entering={
                footerKey === "passed" && !reduce
                  ? passFooterIn
                  : footerKey === "passed:skipped"
                    ? jump
                    : footerIn
              }
              exiting={footerOut}
              style={[
                styles.footer,
                { paddingBottom: Math.max(insets.bottom, 12) },
              ]}
            >
              {view.footer}
            </Animated.View>
          ) : null}
        </LayoutAnimationConfig>
      </KeyboardAvoidingView>
    </View>
  );
}

function RefresherBody({ lesson }: { lesson: Lesson }) {
  return (
    <View style={{ gap: 16 }}>
      {lesson.teaching.slice(0, 1).map((line) => (
        <Text key={line} style={s.lead}>
          {line}
        </Text>
      ))}
      {lesson.frameworks ? (
        <FrameworksList frameworks={lesson.frameworks} />
      ) : null}
      <Kicker>{lesson.gloss}</Kicker>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: D.bg },
  fill: { flex: 1 },
  stage: { flex: 1, overflow: "hidden" },
  content: {
    paddingHorizontal: SIDE_MARGIN,
    paddingTop: CONTENT_TOP,
    paddingBottom: 32,
  },
  // A little above true centre, where the eye reads the middle.
  centered: { flexGrow: 1, justifyContent: "center", paddingBottom: 72 },
  // Content scrolling under the buttons fades out instead of being cut.
  fade: { position: "absolute", left: 0, right: 0, bottom: 0, height: 28 },
  // Content scrolled up softens under the progress bar instead of slicing.
  // Shorter than CONTENT_TOP, so nothing at rest sits under it.
  fadeTop: { position: "absolute", left: 0, right: 0, top: 0, height: 14 },
  footer: {
    paddingHorizontal: SIDE_MARGIN,
    paddingTop: 8,
    gap: 8,
  },
});
