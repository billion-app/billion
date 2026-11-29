import { StyleSheet, Text, View } from "react-native";

import type { AppTranslate } from "~/i18n/app-strings";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestPalette as P, sf, stoppedColor } from "~/styles";
import { lawJourney } from "~/utils/law-journey";

/** Where a bill stands, in the same few words wherever it appears. */
export function progressWords(
  status: string,
  jurisdiction: string | null | undefined,
  t: AppTranslate,
) {
  const { stops, cleared, outcome } = lawJourney(status, jurisdiction);
  if (outcome === "enacted") return t("journey.isLaw");
  if (outcome === "vetoed") return t("progress.vetoed");
  if (outcome === "ended") return t("progress.stopped");
  return cleared === 0
    ? t("progress.start")
    : t("progress.steps", { done: cleared, total: stops.length });
}

/**
 * The path to law at list size: a segment per step, filled only where the
 * status says so, with the same fact in words. The reader draws the same
 * journey in full.
 */
export function BillProgressRail({
  status,
  jurisdiction,
  when,
}: {
  status?: string | null;
  jurisdiction?: string | null;
  /** How long ago it last moved. */
  when?: string;
}) {
  const { t } = useAppTranslation();
  if (!status) return null;
  const { stops, outcome } = lawJourney(status, jurisdiction);
  const words = [progressWords(status, jurisdiction, t), when]
    .filter(Boolean)
    .join(" · ");

  return (
    <View style={s.root} accessible accessibilityLabel={words}>
      <View style={s.row}>
        {stops.map((stop) => (
          <View
            key={stop.id}
            style={[
              s.segment,
              stop.state === "cleared" ? s.cleared : null,
              stop.state === "stopped" ? s.stopped : null,
            ]}
          />
        ))}
      </View>
      <Text
        style={[s.words, outcome === "vetoed" && s.wordsStopped]}
        maxFontSizeMultiplier={1.4}
      >
        {words}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  root: { marginTop: 10, gap: 6 },
  row: { flexDirection: "row", gap: 4 },
  segment: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.18)",
  },
  cleared: { backgroundColor: P.spark },
  stopped: { backgroundColor: stoppedColor },
  words: { ...sf.semibold, fontSize: 13, color: "#E5E5E5" },
  wordsStopped: { color: "#FF9F99" },
});
