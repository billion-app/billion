import { StyleSheet, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";

import { SplitMark } from "~/components/debate/kit";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { BillReaderPalette as R, sf, BillReaderType as T } from "~/styles";
import { trpc } from "~/utils/api";
import { Icon } from "./Icon";
import { ReaderPressable } from "./ReaderPressable";

/**
 * Where a bill's reader leads into its debate: the end of the brief and the
 * bill's first screen. It opens the reader's Debate tab. Reading the count
 * creates nothing.
 */
export function BillDebateEntry({
  billId,
  onOpen,
}: {
  billId: string;
  onOpen: () => void;
}) {
  const { t } = useAppTranslation();
  const count = useQuery(trpc.debate.billArguments.queryOptions({ billId }));
  const n = count.data?.argumentCount;
  const empty = n === 0;
  const action = t(
    empty ? "debate.bill.entry.start" : "debate.bill.entry.join",
  );
  return (
    <ReaderPressable
      depth="card"
      style={s.card}
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={[
        empty
          ? `${t("debate.bill.question")} ${t("debate.bill.entry.empty")}`
          : n
            ? `${t("debate.bill.entry.arguing")}. ${t("debate.bill.entry.count", { count: n })}.`
            : null,
        action,
      ]
        .filter(Boolean)
        .join(" ")}
      testID="bill-debate-entry"
    >
      {empty ? (
        <>
          <Text style={s.kicker}>{t("debate.bill.question")}</Text>
          <Text style={s.lead}>{t("debate.bill.entry.empty")}</Text>
        </>
      ) : n ? (
        <>
          <Text style={s.kicker}>{t("debate.bill.entry.arguing")}</Text>
          <Text style={s.count}>
            {t("debate.bill.entry.count", { count: n })}
          </Text>
        </>
      ) : null}
      <View style={s.mark}>
        <SplitMark />
      </View>
      <View style={s.action}>
        <Text style={s.actionText}>{action}</Text>
        <Icon name="arrowRight" size={18} color={R.text} />
      </View>
    </ReaderPressable>
  );
}

const s = StyleSheet.create({
  card: {
    backgroundColor: R.surface,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: R.rule,
    paddingHorizontal: 16,
    paddingVertical: 16,
    gap: 6,
  },
  kicker: { ...T.label, ...sf.semibold, color: R.muted },
  count: { ...T.title, color: R.text },
  lead: { ...T.body, ...sf.medium, color: R.text },
  mark: { marginTop: 6, marginBottom: 4 },
  action: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 32,
  },
  actionText: { ...T.action, color: R.text },
});
