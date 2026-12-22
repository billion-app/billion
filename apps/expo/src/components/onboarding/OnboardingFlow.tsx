/**
 * The first screen asks what brings the reader here. The news door leads to
 * how a law is made, who to hear about, what matters, alerts and a summary;
 * the debate door to how debate works and a first debate. One step is on screen
 * at a time, so a screen reader only meets what a sighted reader sees.
 */
import { useCallback, useEffect, useState } from "react";
import {
  AccessibilityInfo,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Animated, { FadeInLeft, FadeInRight } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useMutation, useQuery } from "@tanstack/react-query";

import type { SymbolIconName } from "~/components/ui/Icon";
import type { AppStringKey } from "~/i18n/app-strings";
import type { NewsChoices, Setup, StepId } from "~/utils/onboarding-flow";
import type { Door, Sector, TrackingVector } from "~/utils/onboarding-store";
import { requestGreetingPlay } from "~/components/DigestGreetingBar";
import { LanguageButton } from "~/components/LanguageButton";
import { posthog } from "~/config/posthog";
import { accent, accentAlpha } from "~/design/accent";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { useNotificationPrefs } from "~/hooks/useNotificationPrefs";
import { useOnboarding } from "~/hooks/useOnboarding";
import { DigestPalette as P, sf } from "~/styles";
import { trpc } from "~/utils/api";
import { authClient } from "~/utils/auth";
import { LESSON_STEPS } from "~/utils/law-lesson";
import { notificationChoicesForOnboarding } from "~/utils/notification-prefs";
import { newsChoices, onboardingSteps } from "~/utils/onboarding-flow";
import { MIN_SECTORS, SECTOR_SHORT, toggleIn } from "~/utils/onboarding-store";
import { AlertsStep } from "./AlertsStep";
import { DebatePickStep } from "./DebatePickStep";
import { DebateRulesStep } from "./DebateRulesStep";
import { DecidersStep } from "./DecidersStep";
import { DoorsStep } from "./DoorsStep";
import { LawStep } from "./LawStep";
import { ReadyStep } from "./ReadyStep";
import { TopicsStep } from "./TopicsStep";

const DECIDERS: {
  id: TrackingVector;
  label: AppStringKey;
  line: AppStringKey;
}[] = [
  {
    id: "congress",
    label: "onboarding.watch.congress",
    line: "onboarding.line.congress",
  },
  { id: "state", label: "place.ca.name", line: "onboarding.line.state" },
  {
    id: "executive",
    label: "onboarding.watch.executive",
    line: "onboarding.line.executive",
  },
  {
    id: "courts",
    label: "onboarding.watch.courts",
    line: "onboarding.line.courts",
  },
];

/** `SECTOR_SHORT` stays English: it is the stored topic, not the label. */
const TOPICS: {
  id: Sector;
  label: AppStringKey;
  icon: SymbolIconName;
  color: string;
}[] = [
  {
    id: "healthcare",
    label: "onboarding.sector.healthcare",
    icon: "heart",
    color: "#FF7A72",
  },
  {
    id: "fiscal",
    label: "onboarding.sector.fiscal",
    icon: "trendingUp",
    color: accent.main,
  },
  {
    id: "energy",
    label: "onboarding.sector.energy",
    icon: "zap",
    color: accent.partner,
  },
  {
    id: "infrastructure",
    label: "onboarding.sector.infrastructure",
    icon: "bus",
    color: "#E8D5B0",
  },
  {
    id: "technology",
    label: "onboarding.sector.technology",
    icon: "cpu",
    color: "#FF8AC4",
  },
  {
    id: "defense",
    label: "onboarding.sector.defense",
    icon: "shield",
    color: "#30D158",
  },
];

const HEADINGS: Record<StepId, AppStringKey> = {
  doors: "onboarding.doorsTitle",
  law: "onboarding.lawTitle",
  deciders: "onboarding.decidersTitle",
  topics: "onboarding.topicsTitle",
  alerts: "onboarding.alertsTitle",
  ready: "onboarding.readyTitle",
  debateRules: "onboarding.debateTitle",
  debatePick: "onboarding.pickTitle",
};

export function OnboardingFlow({ setup }: { setup: Setup }) {
  const { t } = useAppTranslation();
  const { update: updateNotificationPrefs } = useNotificationPrefs();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const onboarding = useOnboarding();
  const session = authClient.useSession();
  const setPrefs = useMutation(trpc.user.setPreferences.mutationOptions());

  const [index, setIndex] = useState(0);
  const [back, setBack] = useState(false);
  const [lesson, setLesson] = useState(0);
  // The short setup is for the news, so that door is already open.
  const [doors, setDoors] = useState<Door[]>(
    setup === "short" ? ["billion"] : [],
  );
  const [vectors, setVectors] = useState<TrackingVector[]>([]);
  const [sectors, setSectors] = useState<Sector[]>([]);
  const [instant, setInstant] = useState(false);
  const [evening, setEvening] = useState(false);
  const [picked, setPicked] = useState<string>();

  const steps = onboardingSteps(doors, setup);
  const current = steps[index] ?? "doors";
  const isLast = index === steps.length - 1;
  const progress = steps.filter((name) => name !== "doors");
  // The first question has no way past it: the reader picks at least one.
  const mustAnswer = index === 0 && setup === "full";

  // Asked for as soon as the door is picked, so the list is there on arrival.
  const starters = useQuery({
    ...trpc.debate.starters.queryOptions(),
    enabled: doors.includes("trillion"),
  });
  const debate = picked ?? starters.data?.[0]?.id;

  const go = (next: number) => {
    setBack(next < index);
    setIndex(Math.max(0, Math.min(steps.length - 1, next)));
  };

  // The short setup was opened from a shared link or from the offer after it:
  // go back to what the reader was reading, or home.
  const leave = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)");
  }, [router]);

  const finish = useCallback(
    (answers: NewsChoices) => {
      const news = doors.includes("billion");
      const {
        vectors: v,
        sectors: sec,
        ...alerts
      } = newsChoices(doors, answers);
      updateNotificationPrefs(
        notificationChoicesForOnboarding(v, alerts.instant, alerts.evening),
      );
      onboarding.update({
        completed: true,
        deferredClaim: true,
        setupDeferred: false,
        doors,
        vectors: v,
        sectors: sec,
        topics: sec.map((id) => SECTOR_SHORT[id]),
        alerts: { instant: alerts.instant, digest: alerts.evening },
      });
      // A reader who only came to argue chose no news, so nothing to store.
      if (news && session.data?.user) {
        setPrefs.mutate({
          topics: sec.map((id) => SECTOR_SHORT[id]),
          contentTypes: [
            ...(v.includes("congress") || v.includes("state") ? ["bill"] : []),
            ...(v.includes("executive") ? ["exec"] : []),
            ...(v.includes("courts") ? ["court"] : []),
          ],
        });
      }
      posthog.capture("onboarding_complete", {
        doors,
        setup,
        vectors: v,
        sectors: sec,
        instant: alerts.instant,
        evening: alerts.evening,
      });
      void requestGreetingPlay().then(() => {
        if (setup === "short") return leave();
        router.replace("/(tabs)");
        if (doors.includes("trillion") && debate)
          router.push({ pathname: "/debate/[id]", params: { id: debate } });
      });
    },
    [
      doors,
      setup,
      debate,
      leave,
      updateNotificationPrefs,
      onboarding,
      router,
      session.data?.user,
      setPrefs,
    ],
  );

  const picks = TOPICS.filter((topic) => sectors.includes(topic.id)).map(
    (topic) => ({ id: topic.id, label: t(topic.label) }),
  );

  const ready =
    current === "doors"
      ? doors.length > 0
      : current === "deciders"
        ? vectors.length > 0
        : current === "topics"
          ? sectors.length >= MIN_SECTORS
          : current === "debatePick"
            ? !starters.isLoading
            : true;

  const action =
    current === "law" && lesson < LESSON_STEPS
      ? t("onboarding.lawNext")
      : current === "debatePick"
        ? t("onboarding.pickStart")
        : current === "ready" && isLast
          ? t("onboarding.readyStart")
          : t("common.continue");

  const onAction = () => {
    if (!ready) return;
    if (current === "law" && lesson < LESSON_STEPS) {
      setLesson(lesson + 1);
      return;
    }
    if (current === "ready") {
      posthog.capture("onboarding_auth", { path: "explore" });
    }
    if (isLast) {
      finish({ vectors, sectors, instant, evening });
      return;
    }
    go(index + 1);
  };

  // The short setup's first step has nowhere to go back to inside the flow.
  const onQuiet = () => (index === 0 ? notNow() : go(index - 1));
  const notNow = () => {
    onboarding.update({ setupDeferred: true });
    leave();
  };

  const announcement = t(HEADINGS[current]);
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(announcement);
  }, [announcement]);

  return (
    <View style={[s.screen, { paddingTop: insets.top + 6 }]}>
      <StatusBar style="light" />
      <View style={s.top}>
        <View
          style={s.progress}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {current !== "doors"
            ? progress.map((name, at) => (
                <View
                  key={name}
                  style={[
                    s.segment,
                    at <= progress.indexOf(current) && s.segmentOn,
                  ]}
                />
              ))
            : null}
        </View>
        <LanguageButton />
      </View>

      <Animated.View
        key={current}
        style={s.stage}
        entering={(back ? FadeInLeft : FadeInRight).duration(320)}
      >
        {current === "doors" ? (
          <DoorsStep
            selected={doors}
            onToggle={(door) => setDoors((list) => toggleIn(list, door))}
          />
        ) : null}
        {current === "law" ? (
          <LawStep reached={lesson} onReach={setLesson} />
        ) : null}
        {current === "deciders" ? (
          <DecidersStep
            items={DECIDERS.map((item) => ({
              id: item.id,
              label: t(item.label),
              line: t(item.line),
            }))}
            selected={vectors}
            onToggle={(id) => setVectors((list) => toggleIn(list, id))}
          />
        ) : null}
        {current === "topics" ? (
          <TopicsStep
            status={
              sectors.length >= MIN_SECTORS
                ? t("onboarding.followEnough")
                : sectors.length === 0
                  ? t("onboarding.followMark", { count: MIN_SECTORS })
                  : t("onboarding.picked", {
                      done: sectors.length,
                      count: MIN_SECTORS,
                    })
            }
            items={TOPICS.map((item) => ({ ...item, label: t(item.label) }))}
            selected={sectors}
            onToggle={(id) => setSectors((list) => toggleIn(list, id))}
          />
        ) : null}
        {current === "alerts" ? (
          <AlertsStep
            picks={sectors}
            instant={instant}
            evening={evening}
            onInstant={() => setInstant((value) => !value)}
            onEvening={() => setEvening((value) => !value)}
          />
        ) : null}
        {current === "ready" ? <ReadyStep picks={picks} /> : null}
        {current === "debateRules" ? <DebateRulesStep /> : null}
        {current === "debatePick" ? (
          <DebatePickStep
            debates={starters.data}
            loading={starters.isLoading}
            selected={debate}
            onPick={setPicked}
            onRetry={() => void starters.refetch()}
          />
        ) : null}
      </Animated.View>

      <View style={[s.bar, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <TouchableOpacity
          style={[s.cta, !ready && s.ctaOff]}
          activeOpacity={0.85}
          onPress={onAction}
          disabled={!ready}
          accessibilityRole="button"
          accessibilityState={{ disabled: !ready }}
        >
          <Text style={[s.ctaText, !ready && s.ctaTextOff]}>{action}</Text>
        </TouchableOpacity>
        {mustAnswer ? (
          <View style={s.quiet} />
        ) : (
          <TouchableOpacity
            style={s.quiet}
            onPress={onQuiet}
            accessibilityRole="button"
          >
            <Text style={s.quietText}>
              {index > 0 ? t("common.back") : t("onboarding.offerDecline")}
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#000000" },
  top: {
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
    minHeight: 48,
    paddingHorizontal: 24,
    marginBottom: 8,
  },
  progress: { flex: 1, flexDirection: "row", gap: 6 },
  segment: {
    flex: 1,
    height: 5,
    borderRadius: 3,
    backgroundColor: "rgba(255,255,255,0.16)",
  },
  segmentOn: { backgroundColor: P.spark },
  stage: { flex: 1 },
  bar: { paddingHorizontal: 24, paddingTop: 8 },
  cta: {
    minHeight: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    backgroundColor: P.spark,
  },
  ctaOff: { backgroundColor: accentAlpha(0.22) },
  ctaText: { ...sf.heavy, fontSize: 18, color: "#000000" },
  ctaTextOff: { color: "rgba(255,255,255,0.55)" },
  quiet: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  quietText: { ...sf.semibold, fontSize: 16, color: "#AEAEB2" },
});
