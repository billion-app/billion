/**
 * The voter guide's two cases on a ballot question. Closed, each is two lines
 * of the guide's own words, the same for both sides; a tap opens all of it
 * with where it came from.
 */
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import * as WebBrowser from "expo-web-browser";

import type { Side } from "@acme/validators";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { Glyph } from "./glyphs";
import { D, haptic } from "./kit";

/** Lines shown before a case is opened. */
const LINES = 2;

type Argument =
  | { text: string; sourceName?: string; sourceUrl?: string }[]
  | undefined;

export function GuideCases({
  pro,
  con,
  only,
}: {
  pro: Argument;
  con: Argument;
  only?: Side;
}) {
  if (!pro?.length && !con?.length) return null;
  return (
    <View>
      {only === "no" ? null : <GuideCase side="yes" list={pro} />}
      {only === "yes" ? null : <GuideCase side="no" list={con} />}
    </View>
  );
}

function GuideCase({ side, list }: { side: Side; list: Argument }) {
  const { t } = useAppTranslation();
  const [open, setOpen] = useState(false);
  const color = side === "yes" ? D.yes : D.no;
  const points = (list ?? [])
    .flatMap((entry) => entry.text.split(/\n+/))
    .map((point) => point.trim())
    // The guide says so in capitals when nobody filed.
    .filter((point) => point && !/^NO ARGUMENT\b/i.test(point));
  const source = points.length ? list?.[0] : undefined;
  const url = source?.sourceUrl;
  return (
    <Pressable
      onPress={() => {
        haptic.tap();
        setOpen(!open);
      }}
      disabled={!points.length}
      style={({ pressed }) => [s.post, pressed && s.pressed]}
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
    >
      <View style={[s.avatar, { backgroundColor: `${color}22` }]}>
        <Glyph
          name={side === "yes" ? "checked" : "crossed"}
          size={18}
          color={color}
        />
      </View>
      <View style={s.body}>
        <Text style={s.name} maxFontSizeMultiplier={1.6}>
          <Text style={{ color }}>
            {t(
              side === "yes"
                ? "debate.billion.caseFor"
                : "debate.billion.caseAgainst",
            )}
          </Text>
          <Text style={s.who}> {t("debatesTab.voterGuide")}</Text>
        </Text>
        {points.length ? (
          open ? (
            points.map((point, index) => (
              <Text key={index} style={s.text} maxFontSizeMultiplier={1.8}>
                {point}
              </Text>
            ))
          ) : (
            <Text
              style={s.text}
              numberOfLines={LINES}
              maxFontSizeMultiplier={1.8}
            >
              {points.join(" ")}
            </Text>
          )
        ) : (
          <Text style={[s.text, s.none]} maxFontSizeMultiplier={1.8}>
            {t("debatesTab.noArgument")}
          </Text>
        )}
        {open && source?.sourceName ? (
          <Text
            style={s.source}
            maxFontSizeMultiplier={1.6}
            accessibilityRole={url ? "link" : undefined}
            onPress={
              url ? () => void WebBrowser.openBrowserAsync(url) : undefined
            }
          >
            {t("debatesTab.guideFrom", { source: source.sourceName })}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  post: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.line,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  body: { flex: 1, minWidth: 0 },
  name: { fontSize: 15, lineHeight: 20, fontWeight: "600" },
  who: { color: D.muted, fontWeight: "400" },
  text: { color: D.text, fontSize: 15, lineHeight: 21, marginTop: 2 },
  none: { color: D.muted },
  source: { color: D.soft, fontSize: 13, lineHeight: 18, marginTop: 8 },
  pressed: { opacity: 0.6 },
});
