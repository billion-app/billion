/** Where the roster comes from and what it leaves out. */
import { StyleSheet, View } from "react-native";

import type { RouterOutputs } from "~/utils/api";
import { SourceLink } from "~/components/ballot-evidence/BallotEvidence";
import { BallotText as Text } from "~/components/ballot-evidence/BallotText";
import { InkRule } from "~/components/viz/Ink";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { translateAppLabel } from "~/i18n/app-strings";
import { DigestPalette as P, sf } from "~/styles";
import { ROSTER_KINDS } from "~/utils/candidate-roster";
import { DrawnSheet } from "./DrawnSheet";
import { KIND_TITLES } from "./RosterRows";

export const officialRosterUrl = "https://media.sos.ca.gov/media/C26GG.txt";
const COUNTY_OFFICES_URL =
  "https://www.sos.ca.gov/elections/voting-resources/county-elections-offices";

export function RosterCoverage({
  visible,
  onClose,
  roster,
}: {
  visible: boolean;
  onClose: () => void;
  roster: RouterOutputs["candidateBriefs"]["catalog"];
}) {
  const { t, language, locale } = useAppTranslation();
  const { coverage } = roster;
  return (
    <DrawnSheet
      visible={visible}
      title={t("What this list covers")}
      onClose={onClose}
    >
      <Text style={s.body}>
        {coverage.publishedCandidates
          ? t("{count} candidates with reviewed research", {
              count: coverage.publishedCandidates,
            })
          : t(
              "Billion hasn’t reviewed research on any of these people yet. A name here only means the official list has it.",
            )}
      </Text>
      <Text style={s.body}>{roster.scopeLabel}</Text>
      {/* The scope above is the source's English, which says this itself. */}
      {language === "en" ? null : (
        <Text style={s.body}>
          {t("Local coverage is partial. Check your official ballot.")}
        </Text>
      )}

      <View>
        <Text style={s.total}>
          {t("{candidates} candidates · {contests} contests", {
            candidates: coverage.expectedCandidates,
            contests: coverage.expectedRaces,
          })}
        </Text>
        {ROSTER_KINDS.map((kind) => {
          const count = roster.families.find(
            (family) => family.value === kind,
          )?.count;
          return count ? (
            <View key={kind}>
              <InkRule seed={`coverage-${kind}`} flush pageMarginX={22} />
              <View
                style={s.count}
                accessible
                accessibilityLabel={`${translateAppLabel(language, KIND_TITLES[kind])}: ${count}`}
              >
                <Text style={s.countLabel}>{t(KIND_TITLES[kind])}</Text>
                <Text style={s.countNumber}>{count}</Text>
              </View>
            </View>
          ) : null;
        })}
      </View>

      <Text style={s.note}>
        {t(
          "Districts are in number order. Names in each race are in alphabetical order.",
        )}
      </Text>
      <Text style={s.note}>{coverage.sourceName}</Text>
      {coverage.fetchedAt ? (
        <Text style={s.note}>
          {t("Roster retrieved {date}", {
            date: new Date(coverage.fetchedAt).toLocaleString(locale, {
              timeZone: "UTC",
            }),
          })}{" "}
          UTC
        </Text>
      ) : null}
      <SourceLink
        label={t("Official candidate list")}
        url={coverage.sourceUrl ?? officialRosterUrl}
      />
      <SourceLink
        label={t("Find your election office")}
        url={COUNTY_OFFICES_URL}
      />
    </DrawnSheet>
  );
}

const s = StyleSheet.create({
  body: { ...sf.regular, fontSize: 18, lineHeight: 26, color: P.inkOnNight },
  note: { ...sf.regular, fontSize: 15, lineHeight: 21, color: P.quiet },
  total: {
    ...sf.bold,
    fontSize: 20,
    lineHeight: 26,
    marginBottom: 8,
    color: P.inkOnNight,
  },
  count: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    minHeight: 48,
    paddingVertical: 8,
  },
  countLabel: { ...sf.regular, flex: 1, fontSize: 18, color: P.inkOnNight },
  countNumber: {
    ...sf.heavy,
    fontSize: 22,
    color: P.spark,
    fontVariant: ["tabular-nums"],
  },
});
