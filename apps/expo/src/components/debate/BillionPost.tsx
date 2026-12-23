/**
 * Billion's post for one side of a bill. It is a post like any other, with
 * replies, Agree and Disagree; what sets it apart is its words: read from the
 * bill's both-sides summary in the reader's language, labelled as written by
 * Billion from sources, with its real-world examples and numbered sources
 * behind one tap.
 */
import { useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { useQuery } from "@tanstack/react-query";

import type { Side } from "@acme/validators";

import type { BillionPoint, BillionText } from "./model/billion-posts";
import type { LensData } from "~/components/ui";
import { BILLION_LOGO } from "~/components/digest/staticAssets";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { useLanguage } from "~/hooks/useLanguage";
import { trpc } from "~/utils/api";
import {
  readyReaderTranslation,
  translationCachePolicy,
} from "~/utils/translation-cache";
import { Glyph } from "./glyphs";
import { D, DebateSymbol, haptic } from "./kit";
import { billionText, billionTextFromBody } from "./model/billion-posts";

/**
 * Billion's words for one side of a bill, from the same record as the bill's
 * reader, translated when the reader's language has a translation. The
 * server's English words stand in until the record loads.
 */
export function useBillionText(
  billId: string | undefined,
  side: Side | null,
  fallback: string,
): BillionText {
  const { language, isReady } = useLanguage();
  const { data: content } = useQuery({
    ...trpc.content.getById.queryOptions({
      id: billId ?? "",
      language,
      supportsMassachusetts: true,
    }),
    enabled: isReady && !!billId,
  });
  const bill = content?.type === "bill" ? content : null;
  const prepared = readyReaderTranslation(
    language,
    bill?.translationSourceHash,
    bill?.translation,
    null,
  );
  const { data: fetched } = useQuery({
    ...trpc.content.getTranslation.queryOptions({
      id: billId ?? "",
      language: language === "en" ? "es" : language,
      sourceHash: bill?.translationSourceHash,
      supportsMassachusetts: true,
    }),
    staleTime: translationCachePolicy.staleTime,
    enabled: !!bill && language !== "en" && !prepared,
  });
  const translation = readyReaderTranslation(
    language,
    bill?.translationSourceHash,
    prepared,
    fetched,
  );
  const lens = (translation?.lensData ?? bill?.lensData) as LensData | null;
  return (side && billionText(lens, side)) ?? billionTextFromBody(fallback);
}

/**
 * The words a post shows and is quoted by: Billion's in the reader's
 * language, anyone else's as they wrote them.
 */
export function useShownBody<
  P extends { author: { kind: string }; side: Side | null; body: string },
>(post: P | undefined, billId: string | undefined): string | undefined {
  const byBillion = post?.author.kind === "billion";
  const text = useBillionText(
    byBillion ? billId : undefined,
    post?.side ?? null,
    post?.body ?? "",
  );
  return byBillion ? text.body : post?.body;
}

/** Billion's picture: the app's own mark, where a reader's mascot would be. */
export function BillionAvatar({ size = 36 }: { size?: number }) {
  return (
    <Image
      source={BILLION_LOGO}
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.28,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: D.edge,
      }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}

/**
 * The words of Billion's post: closed, its first point; open, every point
 * with its example and the sources. In a list it starts closed; on the
 * post's own page it starts open.
 */
export function BillionBody({
  text,
  initiallyOpen = false,
  large = false,
}: {
  text: BillionText;
  initiallyOpen?: boolean;
  large?: boolean;
}) {
  const { t } = useAppTranslation();
  const [open, setOpen] = useState(initiallyOpen);
  const shown = open ? text.points : text.points.slice(0, 1);
  const more = text.points.length - 1;
  const hasMore =
    more > 0 || text.sources.length > 0 || text.points.some((p) => p.example);
  const toggle = () => {
    haptic.tap();
    setOpen((value) => !value);
  };
  return (
    <View>
      <Text style={s.byline} maxFontSizeMultiplier={1.8}>
        {t(
          text.cited ? "debate.billion.byline" : "debate.billion.bylineUncited",
        )}
      </Text>
      <View style={s.points}>
        {shown.map((point, i) =>
          open ? (
            <Point key={i} point={point} large={large} />
          ) : (
            <Text
              key={i}
              style={[s.body, large && s.bodyLarge]}
              maxFontSizeMultiplier={1.8}
            >
              {point.text}
            </Text>
          ),
        )}
      </View>
      {open && text.sources.length ? <Sources text={text} /> : null}
      {hasMore ? (
        <Pressable
          onPress={toggle}
          style={({ pressed }) => [s.moreRow, pressed && { opacity: 0.5 }]}
          hitSlop={{ top: 6, bottom: 6 }}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityHint={t(
            open ? "debate.billion.a11yClose" : "debate.billion.a11yOpen",
          )}
          testID="debate-billion-more"
        >
          <Text style={s.more} maxFontSizeMultiplier={1.8}>
            {open
              ? t("debate.billion.less")
              : more > 0
                ? t("debate.billion.more", { count: more })
                : t("debate.billion.moreOne")}
          </Text>
          <DebateSymbol
            name={open ? "chevron.up" : "chevron.down"}
            size={11}
            weight="semibold"
            color={D.secondary}
          />
        </Pressable>
      ) : null}
    </View>
  );
}

/** A point, then its real-world example set off as a post sets off a quote. */
function Point({ point, large }: { point: BillionPoint; large: boolean }) {
  const { t } = useAppTranslation();
  const cites = point.sourceIds.length
    ? ` [${point.sourceIds.join(", ")}]`
    : "";
  return (
    <View style={s.point}>
      <Text style={[s.body, large && s.bodyLarge]} maxFontSizeMultiplier={1.8}>
        {point.text}
        {point.example ? null : <Text style={s.cite}>{cites}</Text>}
      </Text>
      {point.example ? (
        <View style={s.example}>
          <Text style={s.exampleText} maxFontSizeMultiplier={1.8}>
            <Text style={s.exampleLabel}>{t("debate.billion.example")} </Text>
            {point.example.fact}
            <Text style={s.cite}>{cites}</Text>
          </Text>
          {point.example.relevance ? (
            <Text style={s.exampleText} maxFontSizeMultiplier={1.8}>
              {point.example.relevance}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

function Sources({ text }: { text: BillionText }) {
  const { t } = useAppTranslation();
  return (
    <View style={s.sources}>
      <Text style={s.sourcesTitle} maxFontSizeMultiplier={1.8}>
        {t("debate.billion.sources")}
      </Text>
      {text.sources.map((source) => (
        <Pressable
          key={source.id}
          onPress={() => {
            haptic.tap();
            void WebBrowser.openBrowserAsync(source.url, {
              presentationStyle:
                WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
            });
          }}
          style={({ pressed }) => [s.source, pressed && { opacity: 0.5 }]}
          accessibilityRole="link"
          hitSlop={{ top: 4, bottom: 4 }}
        >
          <Text style={s.sourceNumber}>{source.id}</Text>
          <Text
            style={s.sourceTitle}
            numberOfLines={2}
            maxFontSizeMultiplier={1.8}
          >
            {source.title}
          </Text>
          <Glyph name="link" size={14} color={D.secondary} />
        </Pressable>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  points: { gap: 12, marginTop: 4 },
  point: { gap: 6 },
  body: { color: D.text, fontSize: 15, lineHeight: 21, fontWeight: "500" },
  bodyLarge: { fontSize: 18, lineHeight: 26 },
  cite: { color: D.soft, fontWeight: "500" },
  example: {
    borderLeftWidth: 1.5,
    borderLeftColor: D.edge,
    paddingLeft: 10,
    gap: 4,
  },
  exampleLabel: { color: D.name, fontWeight: "600" },
  exampleText: { color: D.soft, fontSize: 14, lineHeight: 20 },
  byline: { color: D.soft, fontSize: 13, lineHeight: 18, marginTop: 1 },
  moreRow: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 5,
    marginTop: 8,
  },
  more: { color: D.secondary, fontSize: 15, fontWeight: "600" },
  sources: { marginTop: 14, gap: 8 },
  sourcesTitle: { color: D.soft, fontSize: 13, fontWeight: "600" },
  source: { flexDirection: "row", alignItems: "center", gap: 8 },
  sourceNumber: {
    color: D.soft,
    fontSize: 13,
    fontWeight: "600",
    minWidth: 14,
  },
  sourceTitle: { flex: 1, color: D.text, fontSize: 14, lineHeight: 19 },
});
