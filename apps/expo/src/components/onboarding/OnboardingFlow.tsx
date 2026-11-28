/**
 * Six steps: hello, how a law is made, who to hear about, what matters, alerts
 * and the finish. One step is on screen at a time, so a screen reader only
 * meets what a sighted reader sees.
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
import { useMutation } from "@tanstack/react-query";

import type { SymbolIconName } from "~/components/ui/Icon";
import type { AppStringKey } from "~/i18n/app-strings";
import type { Sector, TrackingVector } from "~/utils/onboarding-store";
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
import { MIN_SECTORS, SECTOR_SHORT, toggleIn } from "~/utils/onboarding-store";
import { AlertsStep } from "./AlertsStep";
import { DecidersStep } from "./DecidersStep";
import { HelloStep } from "./HelloStep";
import { LawStep } from "./LawStep";
import { ReadyStep } from "./ReadyStep";
import { TopicsStep } from "./TopicsStep";

const STEPS = [
  "hello",
  "law",
  "deciders",
  "topics",
  "alerts",
  "ready",
] as const;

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

interface Answers {
  vectors: TrackingVector[];
  sectors: Sector[];
  instant: boolean;
  evening: boolean;
}

/** What a reader who skips the questions starts with. */
const SKIPPED: Answers = {
  vectors: ["congress"],
  sectors: ["technology", "energy", "healthcare"],
  instant: true,
  evening: true,
};

export function OnboardingFlow() {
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
  const [vectors, setVectors] = useState<TrackingVector[]>([]);
  const [sectors, setSectors] = useState<Sector[]>([]);
  const [instant, setInstant] = useState(false);
  const [evening, setEvening] = useState(false);

  const current = STEPS[index] ?? "hello";

  const go = (next: number) => {
    setBack(next < index);
    setIndex(Math.max(0, Math.min(STEPS.length - 1, next)));
  };

  const finish = useCallback(
    (answers: Answers) => {
      const { vectors: v, sectors: sec } = answers;
      updateNotificationPrefs(
        notificationChoicesForOnboarding(v, answers.instant, answers.evening),
      );
      onboarding.update({
        completed: true,
        deferredClaim: true,
        vectors: v,
        sectors: sec,
        topics: sec.map((id) => SECTOR_SHORT[id]),
        alerts: { instant: answers.instant, digest: answers.evening },
      });
      if (session.data?.user) {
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
        vectors: v,
        sectors: sec,
        instant: answers.instant,
        evening: answers.evening,
      });
      void requestGreetingPlay().then(() => {
        router.replace("/(tabs)");
      });
    },
    [updateNotificationPrefs, onboarding, router, session.data?.user, setPrefs],
  );

  const picks = TOPICS.filter((topic) => sectors.includes(topic.id)).map(
    (topic) => ({ id: topic.id, label: t(topic.label) }),
  );

  const ready =
    current === "deciders"
      ? vectors.length > 0
      : current === "topics"
        ? sectors.length >= MIN_SECTORS
        : true;

  const action =
    current === "hello"
      ? t("onboarding.helloStart")
      : current === "law" && lesson < LESSON_STEPS
        ? t("onboarding.lawNext")
        : current === "ready"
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
      finish({ vectors, sectors, instant, evening });
      return;
    }
    go(index + 1);
  };

  const heading: Record<(typeof STEPS)[number], AppStringKey> = {
    hello: "onboarding.helloTitle",
    law: "onboarding.lawTitle",
    deciders: "onboarding.decidersTitle",
    topics: "onboarding.topicsTitle",
    alerts: "onboarding.alertsTitle",
    ready: "onboarding.readyTitle",
  };
  const announcement = t(heading[current]);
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
          {index > 0
            ? STEPS.slice(1).map((name, at) => (
                <View
                  key={name}
                  style={[s.segment, at < index && s.segmentOn]}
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
        {current === "hello" ? <HelloStep /> : null}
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
        <TouchableOpacity
          style={s.quiet}
          onPress={() => (index === 0 ? finish(SKIPPED) : go(index - 1))}
          accessibilityRole="button"
        >
          <Text style={s.quietText}>
            {index === 0 ? t("common.skip") : t("common.back")}
          </Text>
        </TouchableOpacity>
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
