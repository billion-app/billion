/**
 * How to Vote — the plain-language starting point for casting a ballot.
 *
 * The detail screens (How to Vote lookup, election access, election process)
 * already hold the sourced facts, but each one assumes the voter knows which
 * method they want. This screen answers the earlier question — "what are my
 * options, and what does each one take?" — in short lines, icons, and bullets,
 * then hands off to those pages. It is static by design: no address, no
 * provider call, no launch gate, so it works even when the live ballot lookup
 * is unavailable.
 */
import type { Href } from "expo-router";
import {
  Linking,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";

import type { SymbolIconName } from "~/components/ui/Icon";
import type { VotingMethodId } from "~/utils/voting";
import {
  ART_BALLOT,
  ART_CALENDAR,
  ART_CAPITOL,
  ART_MAIL,
} from "~/components/digest/staticAssets";
import { LinkRow } from "~/components/how-to-vote/parts";
import { createRouteErrorBoundary } from "~/components/RouteErrorBoundary";
import { Text } from "~/components/Themed";
import { Icon, Kicker, NavHeader, PrimaryButton } from "~/components/ui";
import { IconBadge } from "~/components/ui/Icon";
import { Swash } from "~/components/ui/marks";
import { accentAlpha } from "~/design/accent";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestPalette as P, sf } from "~/styles";

/** Each way to vote has its own drawn object. */
const METHOD_ART: Record<VotingMethodId, number> = {
  mail: ART_MAIL,
  dropBox: ART_BALLOT,
  earlyInPerson: ART_CALENDAR,
  electionDay: ART_CAPITOL,
};

const BODY = "#E5E5E5";

export const ErrorBoundary = createRouteErrorBoundary("how-to-vote-guide");

interface GuideMethod {
  id: VotingMethodId;
  icon: SymbolIconName;
  title: string;
  /** One short line per point — no paragraphs. */
  points: readonly string[];
  /** When this way suits someone. One line. */
  note: string;
}

export default function HowToVoteGuideScreen() {
  const router = useRouter();
  const { t } = useAppTranslation();

  const METHODS: readonly GuideMethod[] = [
    {
      id: "mail",
      icon: "mail",
      title: t("voteGuide.mail.title"),
      points: [
        t("voteGuide.mail.p1"),
        t("voteGuide.mail.p2"),
        t("voteGuide.mail.p3"),
      ],
      note: t("voteGuide.mail.note"),
    },
    {
      id: "dropBox",
      icon: "inbox",
      title: t("voteGuide.dropBox.title"),
      points: [
        t("voteGuide.dropBox.p1"),
        t("voteGuide.dropBox.p2"),
        t("voteGuide.dropBox.p3"),
      ],
      note: t("voteGuide.dropBox.note"),
    },
    {
      id: "earlyInPerson",
      icon: "calendar",
      title: t("voteGuide.early.title"),
      points: [
        t("voteGuide.early.p1"),
        t("voteGuide.early.p2"),
        t("voteGuide.early.p3"),
      ],
      note: t("voteGuide.early.note"),
    },
    {
      id: "electionDay",
      icon: "flag",
      title: t("voteGuide.electionDay.title"),
      points: [
        t("voteGuide.electionDay.p1"),
        t("voteGuide.electionDay.p2"),
        t("voteGuide.electionDay.p3"),
      ],
      note: t("voteGuide.electionDay.note"),
    },
  ];

  const STEPS: readonly {
    icon: SymbolIconName;
    title: string;
    detail: string;
  }[] = [
    {
      icon: "help",
      title: t("voteGuide.step1.title"),
      detail: t("voteGuide.step1.detail"),
    },
    {
      icon: "vote",
      title: t("voteGuide.step2.title"),
      detail: t("voteGuide.step2.detail"),
    },
    {
      icon: "clock",
      title: t("voteGuide.step3.title"),
      detail: t("voteGuide.step3.detail"),
    },
  ];

  const WHAT_TO_BRING: readonly { icon: SymbolIconName; text: string }[] = [
    { icon: "pin", text: t("voteGuide.bring.address") },
    { icon: "mail", text: t("voteGuide.bring.ballot") },
    {
      icon: "shield",
      text: t("voteGuide.bring.id"),
    },
    { icon: "accessibility", text: t("voteGuide.bring.helper") },
  ];

  // Generic deadline types, not dates. Each one opens the office that
  // publishes the actual date for the current election.
  const DEADLINES: readonly {
    icon: SymbolIconName;
    label: string;
    detail: string;
    url: string;
  }[] = [
    {
      icon: "edit",
      label: t("voteGuide.dates.registration"),
      detail: t("voteGuide.dates.registrationDetail"),
      url: "https://www.sos.ca.gov/elections/upcoming-elections",
    },
    {
      icon: "mail",
      label: t("voteGuide.dates.missing"),
      detail: t("voteGuide.dates.missingDetail"),
      url: "https://www.sos.ca.gov/elections/voting-resources/county-elections-offices",
    },
    {
      icon: "inbox",
      label: t("voteGuide.dates.return"),
      detail: t("voteGuide.dates.returnDetail"),
      url: "https://www.sos.ca.gov/elections/upcoming-elections",
    },
  ];

  const QUESTIONS: readonly {
    icon: SymbolIconName;
    question: string;
    answer: string;
  }[] = [
    {
      icon: "mail",
      question: t("voteGuide.faq.mail"),
      answer: t("voteGuide.faq.mailAnswer"),
    },
    {
      icon: "help",
      question: t("voteGuide.faq.registration"),
      answer: t("voteGuide.faq.registrationAnswer"),
    },
    {
      icon: "accessibility",
      question: t("voteGuide.faq.help"),
      answer: t("voteGuide.faq.helpAnswer"),
    },
  ];

  const TIPS: readonly { icon: SymbolIconName; text: string }[] = [
    { icon: "clock", text: t("voteGuide.tip.hours") },
    {
      icon: "doc",
      text: t("voteGuide.tip.mistake"),
    },
    { icon: "globe", text: t("voteGuide.tip.language") },
  ];

  const KEEP_READING: readonly {
    icon: SymbolIconName;
    label: string;
    detail: string;
    route: Href;
  }[] = [
    {
      icon: "accessibility",
      label: t("voteGuide.reading.access"),
      detail: t("voteGuide.reading.accessDetail"),
      route: "/election-access",
    },
    {
      icon: "users",
      label: t("voteGuide.reading.process"),
      detail: t("voteGuide.reading.processDetail"),
      route: "/election-process",
    },
    {
      icon: "bookmark",
      label: t("voteGuide.reading.notes"),
      detail: t("voteGuide.reading.notesDetail"),
      route: "/ballot-preparation",
    },
  ];

  const openMethod = (method: VotingMethodId) => {
    router.push({ pathname: "/how-to-vote", params: { method } });
  };

  return (
    <View style={s.screen}>
      <NavHeader
        compact
        title={t("voteGuide.title")}
        onBack={() =>
          router.canGoBack() ? router.back() : router.replace("/elections")
        }
      />
      <ScrollView
        style={s.scroll}
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
      >
        <Text style={s.display} accessibilityRole="header">
          {t("voteGuide.title")}
        </Text>
        <Swash />
        <Text style={s.intro}>{t("voteGuide.intro")}</Text>

        {/* A real sequence, so it is numbered and threaded. */}
        <View style={s.steps}>
          {STEPS.map((step, index) => (
            <View key={step.title} style={s.step}>
              <View style={s.stepRail}>
                <Text style={s.stepNumber}>{index + 1}</Text>
                {index < STEPS.length - 1 ? (
                  <View style={s.stepThread} />
                ) : null}
              </View>
              <View style={s.stepBody}>
                <Text style={s.stepTitle}>{step.title}</Text>
                <Text style={s.detail}>{step.detail}</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={s.section}>
          <Kicker>{t("voteGuide.pick")}</Kicker>
          {METHODS.map((method) => (
            <TouchableOpacity
              key={method.id}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={`${method.title}. ${method.points.join(" ")}`}
              accessibilityHint={t("voteGuide.methodHint")}
              onPress={() => openMethod(method.id)}
              style={s.method}
            >
              <View style={s.methodHead}>
                <View style={s.methodHeading}>
                  <Text style={s.methodTitle}>{method.title}</Text>
                  <Text style={s.methodNote}>{method.note}</Text>
                </View>
                <Image
                  source={METHOD_ART[method.id]}
                  style={s.methodArt}
                  contentFit="contain"
                  accessibilityLabel=""
                />
              </View>
              {method.points.map((point) => (
                <View key={point} style={s.point}>
                  <View style={s.tick}>
                    <Icon name="check" size={16} color={P.spark} />
                  </View>
                  <Text style={s.body}>{point}</Text>
                </View>
              ))}
              <View style={s.methodGo}>
                <Icon name="arrowRight" size={20} color={P.spark} />
              </View>
            </TouchableOpacity>
          ))}
        </View>

        <View style={s.section}>
          <Kicker>{t("voteGuide.resources")}</Kicker>
          <LinkRow
            label={t("voteGuide.link.registration")}
            url="https://voterstatus.sos.ca.gov/"
          />
          <LinkRow
            label={t("voteGuide.link.locations")}
            url="https://www.sos.ca.gov/elections/polling-place"
          />
          <LinkRow
            label={t("voteGuide.link.rules")}
            url="https://www.sos.ca.gov/elections/where-and-how"
          />
          <LinkRow
            label={t("voteGuide.link.sameDay")}
            url="https://www.sos.ca.gov/elections/voter-registration/same-day-reg"
          />
          <LinkRow
            label={t("voteGuide.link.outside")}
            url="https://vote.gov/"
          />
        </View>

        <View style={s.section}>
          <Kicker>{t("voteGuide.bring")}</Kicker>
          {WHAT_TO_BRING.map((item) => (
            <View key={item.text} style={s.line}>
              <IconBadge name={item.icon} />
              <Text style={s.body}>{item.text}</Text>
            </View>
          ))}
        </View>

        <View style={s.section}>
          <Kicker>{t("voteGuide.dates")}</Kicker>
          <Text style={s.detail}>{t("voteGuide.datesNote")}</Text>
          {DEADLINES.map((deadline) => (
            <TouchableOpacity
              key={deadline.label}
              activeOpacity={0.7}
              accessibilityRole="link"
              accessibilityLabel={`${deadline.label}. ${deadline.detail}`}
              accessibilityHint={t("common.opensInBrowser")}
              onPress={() => void Linking.openURL(deadline.url)}
              style={s.line}
            >
              <IconBadge name={deadline.icon} />
              <View style={s.lineBody}>
                <Text style={s.lineTitle}>{deadline.label}</Text>
                <Text style={s.detail}>{deadline.detail}</Text>
              </View>
              <Icon name="external" size={18} color={P.spark} />
            </TouchableOpacity>
          ))}
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => router.push("/how-to-vote")}
            style={s.textLink}
          >
            <Text style={s.textLinkLabel}>{t("voteGuide.published")}</Text>
            <Icon name="arrowRight" size={16} color={P.spark} />
          </TouchableOpacity>
        </View>

        <View style={s.section}>
          <Kicker>{t("voteGuide.questions")}</Kicker>
          {QUESTIONS.map((item) => (
            <View key={item.question} style={s.question}>
              <Text style={s.lineTitle}>{item.question}</Text>
              <Text style={s.body}>{item.answer}</Text>
            </View>
          ))}
        </View>

        <View style={s.section}>
          <Kicker>{t("voteGuide.tips")}</Kicker>
          {TIPS.map((tip) => (
            <View key={tip.text} style={s.line}>
              <IconBadge name={tip.icon} />
              <Text style={s.body}>{tip.text}</Text>
            </View>
          ))}
        </View>

        <View style={s.section}>
          <Kicker>{t("voteGuide.reading")}</Kicker>
          {KEEP_READING.map((link) => (
            <TouchableOpacity
              key={link.label}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={`${link.label}. ${link.detail}`}
              onPress={() => router.push(link.route)}
              style={s.line}
            >
              <IconBadge name={link.icon} />
              <View style={s.lineBody}>
                <Text style={s.lineTitle}>{link.label}</Text>
                <Text style={s.detail}>{link.detail}</Text>
              </View>
              <Icon name="arrowRight" size={18} color={P.spark} />
            </TouchableOpacity>
          ))}
        </View>

        <View style={s.section}>
          <Text style={s.ctaTitle}>{t("voteGuide.cta.title")}</Text>
          <Text style={s.detail}>{t("voteGuide.cta.body")}</Text>
          <PrimaryButton
            label={t("voteGuide.cta.button")}
            onPress={() => router.push("/how-to-vote")}
            style={s.ctaButton}
          />
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => router.push("/settings/location")}
            style={s.ctaLink}
          >
            <Icon name="pin" size={16} color={P.spark} />
            <Text style={s.textLinkLabel}>{t("voteGuide.cta.location")}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const RULE = "rgba(255,255,255,0.16)";

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: P.canvas },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 24, paddingBottom: 64 },
  display: {
    ...sf.heavy,
    fontSize: 44,
    lineHeight: 48,
    letterSpacing: -1.5,
    color: P.inkOnNight,
  },
  intro: {
    ...sf.regular,
    fontSize: 18,
    lineHeight: 27,
    color: BODY,
    marginTop: 16,
  },

  steps: { marginTop: 32 },
  step: { flexDirection: "row", gap: 18 },
  stepRail: { width: 28, alignItems: "center" },
  stepNumber: {
    ...sf.heavy,
    fontSize: 34,
    lineHeight: 36,
    color: P.spark,
    fontVariant: ["tabular-nums"],
  },
  stepThread: {
    flex: 1,
    width: 2,
    marginVertical: 8,
    borderRadius: 1,
    backgroundColor: accentAlpha(0.35),
  },
  stepBody: { flex: 1, gap: 4, paddingTop: 5, paddingBottom: 26 },
  stepTitle: {
    ...sf.bold,
    fontSize: 19,
    lineHeight: 24,
    letterSpacing: -0.3,
    color: P.inkOnNight,
  },

  section: {
    marginTop: 40,
    paddingTop: 28,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: RULE,
  },
  detail: { ...sf.regular, fontSize: 15, lineHeight: 22, color: P.quiet },
  body: {
    ...sf.regular,
    flex: 1,
    fontSize: 17,
    lineHeight: 25,
    color: BODY,
  },

  method: {
    paddingTop: 24,
    paddingBottom: 20,
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: RULE,
  },
  methodHead: { flexDirection: "row", alignItems: "center", gap: 12 },
  methodHeading: { flex: 1, gap: 6 },
  methodArt: { width: 104, height: 104 },
  methodTitle: {
    ...sf.heavy,
    fontSize: 26,
    lineHeight: 31,
    letterSpacing: -0.7,
    color: P.inkOnNight,
  },
  methodNote: { ...sf.medium, fontSize: 15, lineHeight: 21, color: P.spark },
  point: { flexDirection: "row", gap: 12 },
  tick: { width: 18, paddingTop: 4 },
  methodGo: { alignSelf: "flex-end" },

  line: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 68,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: RULE,
  },
  lineBody: { flex: 1, gap: 4 },
  lineTitle: {
    ...sf.bold,
    fontSize: 18,
    lineHeight: 23,
    letterSpacing: -0.2,
    color: P.inkOnNight,
  },
  question: {
    gap: 8,
    paddingVertical: 18,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: RULE,
  },
  textLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 48,
    marginTop: 8,
  },
  textLinkLabel: { ...sf.bold, flexShrink: 1, fontSize: 16, color: P.spark },

  ctaTitle: {
    ...sf.heavy,
    fontSize: 26,
    lineHeight: 31,
    letterSpacing: -0.7,
    color: P.inkOnNight,
    marginBottom: 8,
  },
  ctaButton: { marginTop: 20 },
  ctaLink: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    minHeight: 48,
    marginTop: 8,
  },
});
