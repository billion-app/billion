/**
 * The voter guide's two cases on a ballot question, laid out as posts like
 * Billion's on a bill. The words are the guide's own, both sides open to the
 * same length, and each names where it came from.
 */
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import * as WebBrowser from "expo-web-browser";

import type { Side } from "@acme/validators";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { Glyph } from "./glyphs";
import { D, DebateSymbol, haptic } from "./kit";

/** Lines shown before a case is opened. */
const LINES = 5;

type Argument =
  | { text: string; sourceName?: string; sourceUrl?: string }[]
  | undefined;

export function GuideCases({
  pro,
  con,
  only,
  onReply,
}: {
  pro: Argument;
  con: Argument;
  only?: Side;
  onReply: () => void;
}) {
  if (!pro?.length && !con?.length) return null;
  return (
    <View>
      {only === "no" ? null : (
        <GuideCase side="yes" list={pro} onReply={onReply} />
      )}
      {only === "yes" ? null : (
        <GuideCase side="no" list={con} onReply={onReply} />
      )}
    </View>
  );
}

function GuideCase({
  side,
  list,
  onReply,
}: {
  side: Side;
  list: Argument;
  onReply: () => void;
}) {
  const { t } = useAppTranslation();
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);
  const color = side === "yes" ? D.yes : D.no;
  const points = (list ?? [])
    .flatMap((entry) => entry.text.split(/\n+/))
    .map((point) => point.trim())
    // The guide says so in capitals when nobody filed.
    .filter((point) => point && !/^NO ARGUMENT\b/i.test(point));
  const source = points.length ? list?.[0] : undefined;
  const more = points.length - 1;
  const url = source?.sourceUrl;
  return (
    <View style={s.post}>
      <View style={[s.avatar, { backgroundColor: `${color}22` }]}>
        <Glyph
          name={side === "yes" ? "checked" : "crossed"}
          size={20}
          color={color}
        />
      </View>
      <View style={s.body}>
        <Text style={s.name} maxFontSizeMultiplier={1.6}>
          {t("debatesTab.voterGuide")}{" "}
          <Text style={{ color }}>
            {t(
              side === "yes"
                ? "debate.billion.caseFor"
                : "debate.billion.caseAgainst",
            )}
          </Text>
        </Text>
        {source?.sourceName ? (
          <Text
            style={s.byline}
            numberOfLines={2}
            maxFontSizeMultiplier={1.6}
            accessibilityRole={url ? "link" : undefined}
            onPress={
              url ? () => void WebBrowser.openBrowserAsync(url) : undefined
            }
          >
            {t("debatesTab.guideFrom", { source: source.sourceName })}
          </Text>
        ) : null}
        {points.length ? (
          (open ? points : points.slice(0, 1)).map((point, index) => (
            <Text
              key={index}
              style={s.text}
              numberOfLines={open ? undefined : LINES}
              onTextLayout={(event) => {
                if (!open && event.nativeEvent.lines.length >= LINES)
                  setCut(true);
              }}
              maxFontSizeMultiplier={1.8}
            >
              {point}
            </Text>
          ))
        ) : (
          <Text style={[s.text, s.none]} maxFontSizeMultiplier={1.8}>
            {t("debatesTab.noArgument")}
          </Text>
        )}
        {more > 0 || cut ? (
          <Pressable
            onPress={() => {
              haptic.tap();
              setOpen(!open);
            }}
            style={({ pressed }) => [s.moreRow, pressed && s.pressed]}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityState={{ expanded: open }}
          >
            <Text style={s.more} maxFontSizeMultiplier={1.8}>
              {open
                ? t("debate.billion.less")
                : more > 0
                  ? t("debatesTab.morePoints", { count: more })
                  : t("debatesTab.readMore")}
            </Text>
            <DebateSymbol
              name={open ? "chevron.up" : "chevron.down"}
              size={11}
              color={D.secondary}
            />
          </Pressable>
        ) : null}
        <Pressable
          onPress={onReply}
          style={({ pressed }) => [s.reply, pressed && s.pressed]}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t("debate.addArgument.a11y")}
        >
          <Glyph name="reply" size={20} color={D.text} />
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  post: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 6,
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
  name: { color: D.name, fontSize: 15, lineHeight: 20, fontWeight: "600" },
  byline: { color: D.soft, fontSize: 13, lineHeight: 18 },
  text: { color: D.text, fontSize: 15, lineHeight: 21, marginTop: 6 },
  none: { color: D.muted },
  moreRow: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 5,
    marginTop: 8,
  },
  more: { color: D.secondary, fontSize: 15, fontWeight: "600" },
  reply: { alignSelf: "flex-start", paddingVertical: 8 },
  pressed: { opacity: 0.5 },
});
