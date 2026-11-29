import { StyleSheet, Text, View } from "react-native";

import { accent } from "~/design/accent";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestPalette as P, sf } from "~/styles";
import { billProgressFromStatus } from "~/utils/bill-progress";
import {
  STAGE_BUCKETS,
  stageBucket,
  stageBucketKey,
} from "~/utils/bill-stage-bucket";

/** Dim to bright as a bill gets further. Length carries the count. */
const BAR = [
  "#8E8E8E",
  accent.deep,
  accent.mid,
  accent.main,
  accent.bright,
] as const;

/** How many of the bills on screen have reached each step. */
export function StageOverview({
  bills,
}: {
  bills: { status: string; jurisdiction?: string | null }[];
}) {
  const { t } = useAppTranslation();
  if (bills.length === 0) return null;

  const buckets = bills.map((bill) =>
    stageBucket(billProgressFromStatus(bill.status, bill.jurisdiction)),
  );
  const rows = STAGE_BUCKETS.map((id, index) => ({
    id,
    label: t(stageBucketKey(id, bills)),
    color: BAR[index],
    count: buckets.filter((bucket) => bucket === id).length,
  }));
  const most = Math.max(...rows.map((row) => row.count), 1);

  return (
    <View style={s.card}>
      <View style={s.head}>
        <Text
          maxFontSizeMultiplier={1.4}
          style={s.title}
          accessibilityRole="header"
        >
          {t("homeVisual.chart")}
        </Text>
        <Text style={s.note}>
          {t("homeVisual.chartNote", { count: bills.length })}
        </Text>
      </View>
      {rows.map((row) => (
        <View
          key={row.id}
          style={s.row}
          accessible
          accessibilityLabel={`${row.label}: ${row.count}`}
        >
          <View style={s.rowHead}>
            <Text style={s.label}>{row.label}</Text>
            <Text maxFontSizeMultiplier={1.5} style={s.count}>
              {row.count}
            </Text>
          </View>
          <View style={s.track}>
            <View
              style={[
                s.fill,
                {
                  width: `${(row.count / most) * 100}%`,
                  backgroundColor: row.color,
                },
              ]}
            />
          </View>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    marginHorizontal: 20,
    marginTop: 28,
    paddingTop: 28,
    gap: 18,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(255,255,255,0.16)",
  },
  head: { gap: 2, marginBottom: 2 },
  title: {
    ...sf.heavy,
    fontSize: 22,
    letterSpacing: -0.4,
    color: P.inkOnNight,
  },
  note: { ...sf.regular, fontSize: 13, color: P.quiet },
  row: { gap: 6 },
  rowHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    gap: 12,
  },
  label: { ...sf.medium, flexShrink: 1, fontSize: 15, color: P.inkOnNight },
  count: {
    ...sf.heavy,
    fontSize: 20,
    color: P.inkOnNight,
    fontVariant: ["tabular-nums"],
  },
  track: {
    height: 8,
    justifyContent: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(255,255,255,0.12)",
  },
  fill: {
    height: 6,
    borderRadius: 3,
  },
});
