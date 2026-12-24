/**
 * Each side's official case, laid out as two replies in a thread. The words are
 * the voter guide's own, cut only by line count, and both sides get the same
 * number of lines.
 */
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import type { Side } from "@acme/validators";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { Glyph } from "./glyphs";
import { D, haptic } from "./kit";

const LINES = 3;
/** Roughly what three lines hold; longer text offers to open. */
const LONG = 120;

type Argument = { text: string }[] | undefined;

/** The guide says so in capitals when nobody filed. */
const filed = (list: Argument) => {
  const text = list?.[0]?.text.trim();
  return text && !/^NO ARGUMENT\b/i.test(text) ? text : null;
};

export function Cases({
  pro,
  con,
  onExpand,
}: {
  pro: Argument;
  con: Argument;
  onExpand?: () => void;
}) {
  if (!pro?.length && !con?.length) return null;
  return (
    <View style={s.cases}>
      <Case side="yes" text={filed(pro)} onExpand={onExpand} />
      <Case side="no" text={filed(con)} onExpand={onExpand} />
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
        <Text style={s.who} maxFontSizeMultiplier={1.6}>
          <Text style={[s.side, { color }]}>
            {t(side === "yes" ? "debate.tab.yes" : "debate.tab.no")}
          </Text>
          {` ${t("debatesTab.fromGuide")}`}
        </Text>
        <Text
          style={[s.text, !text && s.none]}
          numberOfLines={open ? undefined : LINES}
          maxFontSizeMultiplier={1.6}
        >
          {text ?? t("debatesTab.noArgument")}
        </Text>
        {text && text.length > LONG ? (
          <Pressable
            onPress={() => {
              haptic.tap();
              if (!open) onExpand?.();
              setOpen(!open);
            }}
            hitSlop={10}
            accessibilityRole="button"
          >
            <Text style={s.more} maxFontSizeMultiplier={1.6}>
              {t(open ? "debatesTab.less" : "debatesTab.more")}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  cases: { gap: 12, marginTop: 12 },
  case: { flexDirection: "row", gap: 10 },
  mark: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  body: { flex: 1, minWidth: 0 },
  who: { color: D.muted, fontSize: 15, lineHeight: 20 },
  side: { fontWeight: "600" },
  text: { color: D.text, fontSize: 15, lineHeight: 21, marginTop: 1 },
  none: { color: D.muted },
  more: { color: D.muted, fontSize: 15, lineHeight: 21 },
});
