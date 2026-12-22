import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import type { BillTextProvenance } from "@acme/validators";

import type { BillPendingLines } from "./bill-pending";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import {
  BillReaderPalette as R,
  BillReaderSpace as S,
  sf,
  BillReaderType as T,
} from "~/styles";
import { billPendingActionKey } from "./bill-pending";
import { Icon } from "./Icon";

export function BillPending({
  lines,
  text,
  onRead,
  onOpenCongress,
}: {
  lines: BillPendingLines;
  text: BillTextProvenance | null | undefined;
  onRead: () => void;
  onOpenCongress: () => void;
}) {
  const { t } = useAppTranslation();
  return (
    <View testID="bill-pending" style={s.root}>
      <Text style={s.intro} accessibilityRole="header">
        {t("billPending.title")}
      </Text>
      <View style={s.group}>
        {lines.facts.map((line, index) => (
          <Text key={line} style={index === 0 ? s.lead : s.body}>
            {line}
          </Text>
        ))}
      </View>
      <View style={s.group}>
        {lines.waiting.map((line) => (
          <Text key={line} style={s.body}>
            {line}
          </Text>
        ))}
      </View>
      <TouchableOpacity
        style={s.link}
        onPress={text ? onRead : onOpenCongress}
        accessibilityRole="button"
        testID="bill-pending-read"
      >
        <Text style={s.linkText}>{t(billPendingActionKey(text))}</Text>
        <Icon name="arrowRight" size={16} color={R.secondary} />
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  root: { gap: S.group, marginTop: S.group },
  intro: {
    ...sf.heavy,
    fontSize: 24,
    lineHeight: 31,
    letterSpacing: -0.5,
    color: R.text,
  },
  group: { gap: 8 },
  lead: { ...T.body, ...sf.medium, color: R.text },
  body: { ...T.body, color: R.reading },
  link: {
    flexDirection: "row",
    alignItems: "center",
    gap: S.inline,
    alignSelf: "flex-start",
    minHeight: 44,
  },
  linkText: { ...sf.bold, fontSize: 17, color: R.secondary },
});
