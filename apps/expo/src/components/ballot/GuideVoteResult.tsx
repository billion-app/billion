import { StyleSheet, View } from "react-native";
import { useIsFocused } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import type { GuideListStamp } from "./guide-list-stamp";
import type { RouterOutputs } from "~/utils/api";
import { SourceLink } from "~/components/ballot-evidence/BallotEvidence";
import { Text } from "~/components/Themed";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { usePollVisibility } from "~/hooks/usePollVisibility";
import { DigestPalette as P, sf } from "~/styles";
import { trpc } from "~/utils/api";
import { sharePercent } from "~/utils/ballot-score";
import { CountStroke } from "./CountStroke";
import { resultsReported } from "./guide-list-stamp";

type Snapshot = RouterOutputs["civic"]["getCaliforniaGuideResults"];
type Reported = Extract<Snapshot, { status: "reported" }>;
export type GuideVote =
  | Reported["candidates"][string]
  | Reported["measures"][string];

/** `spoken` adds the reporting status and time, for screen readers. */
type VoteLabelForm = "full" | "spoken";

export function formatReportedAt(iso: string, language: string) {
  return new Date(iso).toLocaleString(language, {
    timeZone: "America/Los_Angeles",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
}

export function useGuideVoteLabel(
  result: GuideVote | undefined,
  status: Snapshot["status"] | "loading",
  form: VoteLabelForm = "full",
) {
  const { t, language } = useAppTranslation();
  const percent = (value: number) =>
    `${new Intl.NumberFormat(language, { maximumFractionDigits: 1 }).format(value)}%`;
  const count = (value: number) =>
    new Intl.NumberFormat(language).format(value);
  if (!result)
    return t(
      status === "pending"
        ? "Results pending"
        : status === "loading"
          ? "Checking results…"
          : "Results unavailable",
    );
  if (!result.totalVotes) return t("No votes counted yet");
  if ("yes" in result) {
    const label = `${t("Yes")} ${percent(result.yes.share)} · ${t("No")} ${percent(result.no.share)} · ${t(result.yes.standing === "tied" ? "Tied" : result.yes.standing === "leading" ? "Yes is ahead" : "No is ahead")}`;
    return form === "spoken"
      ? `${label}. ${t("Yes")} ${count(result.yes.votes)}, ${t("No")} ${count(result.no.votes)}. ${result.reportingLabel}. ${new Date(result.reportedAt).toLocaleString(language)}`
      : label;
  }
  const label = `${percent(result.share)} · ${t("{count} votes", { count: count(result.votes) })}${result.standing === "leading" ? ` · ${t("Leading")}` : result.standing === "tied" ? ` · ${t("Tied")}` : ` · ${t("{rank} of {total}", { rank: result.rank, total: result.fieldSize })}`}`;
  return form === "spoken"
    ? `${label}. ${result.reportingLabel}. ${new Date(result.reportedAt).toLocaleString(language)}`
    : label;
}

/** One person's count: their share large, drawn as a stroke, then the votes. */
export function GuideVoteResult({
  result,
  status,
}: {
  result?: GuideVote;
  status: Snapshot["status"] | "loading";
}) {
  const label = useGuideVoteLabel(result, status);
  const { language, t } = useAppTranslation();
  const count =
    result && !("yes" in result) && result.totalVotes > 0 ? result : undefined;
  if (!count) return <Text style={s.label}>{label}</Text>;
  const leading = count.standing === "leading";
  return (
    <View
      style={s.container}
      accessible
      accessibilityLabel={`${label}. ${t("Reported results")}, ${formatReportedAt(count.reportedAt, language)}`}
    >
      <Text style={[s.share, leading && s.leading]}>
        {sharePercent(count.share)}
      </Text>
      <CountStroke yes={count.share} seed={`${count.rank}-${count.votes}`} />
      <Text style={s.label}>
        {[
          t("{count} votes", {
            count: new Intl.NumberFormat(language).format(count.votes),
          }),
          leading
            ? t("Leading")
            : count.standing === "tied"
              ? t("Tied")
              : t("{rank} of {total}", {
                  rank: count.rank,
                  total: count.fieldSize,
                }),
        ].join(" · ")}
      </Text>
      <Text style={s.timestamp}>
        {t("Reported results")} · {formatReportedAt(count.reportedAt, language)}
      </Text>
    </View>
  );
}
const POLL_NOTE = {
  loading: "Checking polls…",
  unavailable: "Polling unavailable",
  none: "No polls in our sources",
  other: "No other polls in our sources",
} as const;

export function GuideListStampLine({ stamp }: { stamp: GuideListStamp }) {
  const { t, language } = useAppTranslation();
  const time =
    stamp.results && formatReportedAt(stamp.results.reportedAt, language);
  const polls = stamp.polls && t(POLL_NOTE[stamp.polls]);
  return (
    <Text
      style={s.timestamp}
      accessibilityLabel={[
        stamp.results &&
          [t("Reported results"), stamp.results.reportingLabel, time]
            .filter(Boolean)
            .join(", "),
        polls,
      ]
        .filter(Boolean)
        .join(". ")}
    >
      {[stamp.results && `${t("Reported results")} · ${time}`, polls]
        .filter(Boolean)
        .join(" · ")}
    </Text>
  );
}

export function GuideVoteDetails({
  electionDate,
  candidateKey,
}: {
  electionDate: string;
  candidateKey: string;
}) {
  const { t } = useAppTranslation();
  const { showPolls } = usePollVisibility();
  const focused = useIsFocused();
  const query = useQuery(
    trpc.civic.getCaliforniaGuideStandings.queryOptions(undefined, {
      staleTime: 60_000,
      enabled: focused,
      refetchInterval: focused ? 60_000 : false,
    }),
  );
  const snapshot =
    !query.isError && query.data?.electionDate === electionDate
      ? query.data
      : undefined;
  const standing = snapshot?.candidates[candidateKey];
  const result = standing?.kind === "official" ? standing.result : undefined;
  return (
    <View style={{ gap: 8 }}>
      {result ? (
        <GuideVoteResult result={result} status="reported" />
      ) : showPolls && !resultsReported(snapshot) ? (
        <Text style={s.label}>
          {t(
            query.isPending
              ? "Checking polls…"
              : query.isError || !snapshot || !standing
                ? "Polling unavailable"
                : "No poll available in our sources",
          )}
        </Text>
      ) : null}
      <SourceLink
        label={t("Official election results")}
        url={result?.sourceUrl ?? "https://electionresults.sos.ca.gov/"}
      />
    </View>
  );
}

const s = StyleSheet.create({
  container: { alignSelf: "stretch", alignItems: "center", gap: 8 },
  share: {
    ...sf.heavy,
    fontSize: 56,
    lineHeight: 62,
    letterSpacing: -2,
    color: P.inkOnNight,
    fontVariant: ["tabular-nums"],
  },
  leading: { color: P.spark },
  label: {
    ...sf.semibold,
    fontSize: 19,
    lineHeight: 25,
    textAlign: "center",
    color: P.inkOnNight,
  },
  timestamp: { ...sf.regular, fontSize: 15, lineHeight: 21, color: P.quiet },
});
