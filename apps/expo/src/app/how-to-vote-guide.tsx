/**
 * How to Vote — the plain-language starting point for casting a ballot.
 *
 * The detail screens (How to Vote lookup, election access, election process)
 * already hold the sourced facts, but each one assumes the voter knows which
 * method they want. This screen answers the earlier question — "what are my
 * options, and what does each one take?" — in short sections of one-line
 * rows, each way to vote with its own drawn object, then hands off to those
 * pages. It is static by design: no address and
 * no provider call. While the address lookup is gated, rows that would open it
 * stay informational so no tap ends at the gate.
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
import { useQuery } from "@tanstack/react-query";

import type { SymbolIconName } from "~/components/ui/Icon";
import type { AppTranslate } from "~/i18n/app-strings";
import {
  ART_BALLOT,
  ART_CALENDAR,
  ART_CAPITOL,
  ART_MAIL,
} from "~/components/digest/staticAssets";
import { createRouteErrorBoundary } from "~/components/RouteErrorBoundary";
import { Text } from "~/components/Themed";
import { Icon, Kicker, NavHeader, PrimaryButton } from "~/components/ui";
import { IconBadge } from "~/components/ui/Icon";
import { Swash } from "~/components/ui/marks";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestPalette as P, sf } from "~/styles";
import { trpc } from "~/utils/api";
import { electionsAreLive } from "~/utils/elections-live";

export const ErrorBoundary = createRouteErrorBoundary("how-to-vote-guide");

type GuideRow = {
  icon: SymbolIconName;
  title: string;
  note?: string;
  /** A way to vote has its own drawn object in place of a badge. */
  art?: number;
} & (
  | { route: Href; url?: never }
  | { url: string; route?: never }
  | { route?: never; url?: never }
);

interface GuideSection {
  title: string;
  note?: string;
  rows: readonly GuideRow[];
}

function guideSections(
  t: AppTranslate,
  lookupLive: boolean,
): readonly GuideSection[] {
  const lookup = (route: Href) => (lookupLive ? { route } : {});
  return [
    {
      title: t("voteGuide.ways"),
      rows: [
        {
          icon: "mail",
          title: t("voteGuide.mail.title"),
          art: ART_MAIL,
          note: t("voteGuide.mail.p1"),
          ...lookup({ pathname: "/how-to-vote", params: { method: "mail" } }),
        },
        {
          icon: "inbox",
          title: t("voteGuide.dropBox.title"),
          art: ART_BALLOT,
          note: t("voteGuide.dropBox.p3"),
          ...lookup({
            pathname: "/how-to-vote",
            params: { method: "dropBox" },
          }),
        },
        {
          icon: "calendar",
          title: t("voteGuide.early.title"),
          art: ART_CALENDAR,
          note: t("voteGuide.early.p3"),
          ...lookup({
            pathname: "/how-to-vote",
            params: { method: "earlyInPerson" },
          }),
        },
        {
          icon: "flag",
          title: t("voteGuide.electionDay.title"),
          art: ART_CAPITOL,
          note: t("voteGuide.electionDay.p3"),
          ...lookup({
            pathname: "/how-to-vote",
            params: { method: "electionDay" },
          }),
        },
      ],
    },
    {
      // Generic deadline types, not dates. Each one opens the office that
      // publishes the actual date for the current election.
      title: t("voteGuide.dates"),
      note: t("voteGuide.datesNote"),
      rows: [
        {
          icon: "edit",
          title: t("voteGuide.dates.registration"),
          note: t("voteGuide.dates.registrationDetail"),
          url: "https://www.sos.ca.gov/elections/upcoming-elections",
        },
        {
          icon: "mail",
          title: t("voteGuide.dates.missing"),
          note: t("voteGuide.dates.missingDetail"),
          url: "https://www.sos.ca.gov/elections/voting-resources/county-elections-offices",
        },
        {
          icon: "inbox",
          title: t("voteGuide.dates.return"),
          note: t("voteGuide.dates.returnDetail"),
          url: "https://www.sos.ca.gov/elections/upcoming-elections",
        },
        ...(lookupLive
          ? [
              {
                icon: "doc",
                title: t("voteGuide.published"),
                route: "/how-to-vote",
              } as const,
            ]
          : []),
      ],
    },
    {
      title: t("voteGuide.beforeYouGo"),
      rows: [
        { icon: "mail", title: t("voteGuide.bring.ballot") },
        {
          icon: "shield",
          title: t("voteGuide.bring.id"),
          url: "https://www.sos.ca.gov/elections/where-and-how",
        },
        { icon: "accessibility", title: t("voteGuide.bring.helper") },
        { icon: "clock", title: t("voteGuide.tip.hours") },
        { icon: "doc", title: t("voteGuide.tip.mistake") },
      ],
    },
    {
      title: t("voteGuide.help"),
      rows: [
        {
          icon: "users",
          title: t("voteGuide.reading.process"),
          note: t("voteGuide.reading.processDetail"),
          route: "/election-process",
        },
        {
          icon: "accessibility",
          title: t("voteGuide.reading.access"),
          note: t("voteGuide.reading.accessDetail"),
          route: "/election-access",
        },
        {
          icon: "vote",
          title: t("voteGuide.link.registration"),
          url: "https://voterstatus.sos.ca.gov/",
        },
        {
          icon: "book",
          title: t("Official voter guide"),
          url: "https://voterguide.sos.ca.gov/",
        },
        {
          icon: "pin",
          title: t("voteGuide.link.locations"),
          url: "https://www.sos.ca.gov/elections/polling-place",
        },
        {
          icon: "globe",
          title: t("voteGuide.link.outside"),
          url: "https://vote.gov/",
        },
      ],
    },
  ];
}

function GuideRowView({ row }: { row: GuideRow }) {
  const router = useRouter();
  const { t } = useAppTranslation();
  const body = (
    <>
      {row.art ? null : <IconBadge name={row.icon} />}
      <View style={s.rowBody}>
        <Text style={row.art ? s.wayTitle : s.rowTitle}>{row.title}</Text>
        {row.note ? <Text style={s.rowNote}>{row.note}</Text> : null}
      </View>
      {row.art ? (
        <Image
          source={row.art}
          style={s.wayArt}
          contentFit="contain"
          accessibilityLabel=""
        />
      ) : null}
    </>
  );
  const style = s.row;
  const label = row.note ? `${row.title}. ${row.note}` : row.title;
  const { route, url } = row;
  if (route)
    return (
      <TouchableOpacity
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={() => router.push(route)}
        style={style}
      >
        {body}
        <Icon name="arrowRight" size={18} color={P.spark} />
      </TouchableOpacity>
    );
  if (url)
    return (
      <TouchableOpacity
        activeOpacity={0.8}
        accessibilityRole="link"
        accessibilityLabel={label}
        accessibilityHint={t("common.opensInBrowser")}
        onPress={() => void Linking.openURL(url).catch(() => undefined)}
        style={style}
      >
        {body}
        <Icon name="external" size={18} color={P.spark} />
      </TouchableOpacity>
    );
  return (
    <View accessible accessibilityLabel={label} style={style}>
      {body}
    </View>
  );
}

export default function HowToVoteGuideScreen() {
  const router = useRouter();
  const { t } = useAppTranslation();
  const availability = useQuery({
    ...trpc.civic.getBallotAvailability.queryOptions(),
    retry: false,
  });
  const lookupLive = electionsAreLive(
    availability.isError ? undefined : availability.data,
  );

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
        <Text accessibilityRole="header" style={s.display}>
          {t("voteGuide.title")}
        </Text>
        <Swash />
        <Text style={s.introText}>{t("voteGuide.intro")}</Text>

        {guideSections(t, lookupLive).map((section) => (
          <View key={section.title} style={s.section}>
            <Kicker>{section.title}</Kicker>
            {section.note ? (
              <Text style={s.sectionNote}>{section.note}</Text>
            ) : null}
            {section.rows.map((row) => (
              <GuideRowView key={row.title} row={row} />
            ))}
          </View>
        ))}

        {lookupLive && (
          <View style={s.section}>
            <Text style={s.ctaTitle}>{t("voteGuide.cta.title")}</Text>
            <Text style={s.sectionNote}>{t("voteGuide.cta.body")}</Text>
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
              <Text style={s.ctaLinkText}>{t("voteGuide.cta.location")}</Text>
            </TouchableOpacity>
          </View>
        )}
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
  introText: {
    ...sf.regular,
    fontSize: 18,
    lineHeight: 27,
    color: "#E5E5E5",
    marginTop: 16,
  },
  section: {
    marginTop: 40,
    paddingTop: 28,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: RULE,
  },
  sectionNote: { ...sf.regular, fontSize: 15, lineHeight: 22, color: P.quiet },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 68,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: RULE,
  },
  rowBody: { flex: 1, minWidth: 0, gap: 4 },
  rowTitle: {
    ...sf.bold,
    fontSize: 18,
    lineHeight: 23,
    letterSpacing: -0.2,
    color: P.inkOnNight,
  },
  rowNote: { ...sf.regular, fontSize: 15, lineHeight: 22, color: P.quiet },
  wayTitle: {
    ...sf.heavy,
    fontSize: 24,
    lineHeight: 29,
    letterSpacing: -0.6,
    color: P.inkOnNight,
  },
  wayArt: { width: 84, height: 84 },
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
  ctaLinkText: { ...sf.bold, flexShrink: 1, fontSize: 16, color: P.spark },
});
