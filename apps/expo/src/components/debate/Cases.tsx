/**
 * Each side's official case, laid out as two replies in a thread. The words are
 * the voter guide's own, cut only by line count, and both sides get the same
 * number of lines.
 */
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import type { Side } from "@acme/validators";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { Glyph } from "./glyphs";
import { D, haptic } from "./kit";

const LINES = 2;

type Argument = { text: string }[] | undefined;

/** The guide says so in capitals when nobody filed. */
export const filed = (list: Argument) => {
  const text = list?.[0]?.text.trim();
  return text && !/^NO ARGUMENT\b/i.test(text) ? text : null;
};

export function Cases({
  pro,
  con,
  onExpand,
  only,
}: {
  pro: Argument;
  con: Argument;
  only?: Side;
  onExpand?: () => void;
}) {
  if (!pro?.length && !con?.length) return null;
  return (
    <View style={s.cases}>
      {only === "no" ? null : (
        <Case side="yes" text={filed(pro)} onExpand={onExpand} />
      )}
      {only === "yes" ? null : (
        <Case side="no" text={filed(con)} onExpand={onExpand} />
      )}
    </View>
  );
}

function Case({
  side,
  text,
  onExpand,
}: {
  side: Side;
  text: string | null;
  onExpand?: () => void;
}) {
  const { t } = useAppTranslation();
  const [open, setOpen] = useState(false);
  const color = side === "yes" ? D.yes : D.no;
  return (
    <View style={s.case}>
      <View style={[s.mark, { backgroundColor: `${color}22` }]}>
        <Glyph
          name={side === "yes" ? "checked" : "crossed"}
          size={20}
          color={color}
        />
      </View>
      <View style={s.body}>
        <Text style={[s.side, { color }]} maxFontSizeMultiplier={1.6}>
          {t(side === "yes" ? "debate.tab.yes" : "debate.tab.no")}
        </Text>
        {/* The words open in full when tapped. */}
        <Text
          style={[s.text, !text && s.none]}
          numberOfLines={open ? undefined : LINES}
          onPress={
            text
              ? () => {
                  haptic.tap();
                  if (!open) onExpand?.();
                  setOpen(!open);
                }
              : undefined
          }
          maxFontSizeMultiplier={1.6}
        >
          {text ?? t("debatesTab.noArgument")}
        </Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  cases: { gap: 18, marginTop: 16 },
  case: { flexDirection: "row", gap: 12 },
  mark: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  body: { flex: 1, minWidth: 0 },
  side: { fontSize: 15, fontWeight: "600", lineHeight: 20 },
  text: { color: D.text, fontSize: 15, lineHeight: 23, marginTop: 4 },
  none: { color: D.muted },
});
