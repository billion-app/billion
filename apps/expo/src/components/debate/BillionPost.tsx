/**
 * Billion's argument for each side of a bill, shown as a post in the bill's
 * debate. It looks like a reader's argument, written by Billion, and keeps
 * what makes it honest: it says it was written from sources, it lists them,
 * and it has no Agree, Disagree or Changed my mind, because nobody votes on
 * it. It is not stored as a post, so it can't be replied to in a thread;
 * "Make your own point" starts the reader's own argument instead.
 */
import { useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { useQuery } from "@tanstack/react-query";

import type { BillionPoint, BillionPost } from "./model/billion-posts";
import type { LensData } from "~/components/ui";
import { BILLION_LOGO } from "~/components/digest/staticAssets";
import { billionSummary } from "~/components/ui/billion-summary";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { useLanguage } from "~/hooks/useLanguage";
import { queryClient, trpc } from "~/utils/api";
import { readyReaderTranslation } from "~/utils/translation-cache";
import { Glyph } from "./glyphs";
import { D, DebateSymbol, haptic, SIDE_COLOR } from "./kit";
import { billionPosts } from "./model/billion-posts";
import { MoveRow, rowStyles } from "./Row";

/**
 * Billion's posts for a bill, read from the same record as the bill's
 * reader, so arriving from the reader costs nothing. A reader translation
 * already fetched is used; English stands in otherwise.
 */
export function useBillionPosts(billId: string | undefined): BillionPost[] {
  const { language, isReady } = useLanguage();
  const { data: content } = useQuery({
    ...trpc.content.getById.queryOptions({
      id: billId ?? "",
      language,
      supportsMassachusetts: true,
    }),
    enabled: isReady && !!billId,
  });
  if (!billId || content?.type !== "bill") return [];
  const translation = readyReaderTranslation(
    language,
    content.translationSourceHash,
    content.translation,
    language === "en"
      ? null
      : queryClient.getQueryData(
          trpc.content.getTranslation.queryOptions({
            id: billId,
            language,
            sourceHash: content.translationSourceHash,
            supportsMassachusetts: true,
          }).queryKey,
        ),
  );
  return billionPosts(
    billionSummary({
      lens: (translation?.lensData ?? content.lensData) as LensData | null,
      article: content.articleContent,
      translatedArticle: translation?.articleContent,
    }),
  );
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
 * One of Billion's posts in a debate's list. Closed, it shows its first
 * point like any post; a tap opens every point and the sources in place.
 */
export function BillionPostRow({
  post,
  onArgueBack,
}: {
  post: BillionPost;
  onArgueBack: () => void;
}) {
  const { t } = useAppTranslation();
  const [open, setOpen] = useState(false);
  const shown = open ? post.points : post.points.slice(0, 1);
  const more = post.points.length - 1;
  const hasMore =
    more > 0 || post.sources.length > 0 || post.points.some((p) => p.example);
  const toggle = () => {
    haptic.tap();
    setOpen((value) => !value);
  };
  return (
    <Pressable
      onPress={toggle}
      style={({ pressed }) => [rowStyles.post, pressed && s.pressed]}
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      accessibilityHint={t(
        open ? "debate.billion.a11yClose" : "debate.billion.a11yOpen",
      )}
      testID={`debate-${post.id}`}
    >
      <BillionAvatar />
      <View style={rowStyles.body}>
        <View style={rowStyles.who}>
          <Text style={rowStyles.name} maxFontSizeMultiplier={1.8}>
            Billion
          </Text>
          {post.side ? (
            <Text
              style={[rowStyles.side, { color: SIDE_COLOR[post.side] }]}
              maxFontSizeMultiplier={1.8}
            >
              {t(
                post.side === "yes"
                  ? "debate.billion.caseFor"
                  : "debate.billion.caseAgainst",
              )}
            </Text>
          ) : null}
        </View>
        <Text style={s.byline} maxFontSizeMultiplier={1.8}>
          {t(
            post.cited
              ? "debate.billion.byline"
              : "debate.billion.bylineUncited",
          )}
        </Text>
        <View style={s.points}>
          {shown.map((point, i) =>
            open ? (
              <Point key={i} point={point} />
            ) : (
              <Text key={i} style={s.body} maxFontSizeMultiplier={1.8}>
                {point.text}
              </Text>
            ),
          )}
        </View>
        {open && post.sources.length ? <Sources post={post} /> : null}
        {hasMore ? (
          <View style={s.moreRow}>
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
          </View>
        ) : null}
        <MoveRow>
          <Pressable
            onPress={onArgueBack}
            style={({ pressed }) => [s.move, pressed && { opacity: 0.4 }]}
            hitSlop={{ top: 4, bottom: 4 }}
            accessibilityRole="button"
            accessibilityHint={t("debate.billion.argueBackHint")}
            testID={`debate-${post.id}-argue`}
          >
            <Glyph name="reply" size={18} color={D.text} />
            <Text style={s.moveText} maxFontSizeMultiplier={1.6}>
              {t("debate.billion.argueBack")}
            </Text>
          </Pressable>
        </MoveRow>
      </View>
    </Pressable>
  );
}

/** A point, then its real-world example set off as a post sets off a quote. */
function Point({ point }: { point: BillionPoint }) {
  const { t } = useAppTranslation();
  const cites = point.sourceIds.length
    ? ` [${point.sourceIds.join(", ")}]`
    : "";
  return (
    <View style={s.point}>
      <Text style={s.body} maxFontSizeMultiplier={1.8}>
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

function Sources({ post }: { post: BillionPost }) {
  const { t } = useAppTranslation();
  return (
    <View style={s.sources}>
      <Text style={s.sourcesTitle} maxFontSizeMultiplier={1.8}>
        {t("debate.billion.sources")}
      </Text>
      {post.sources.map((source) => (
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
  pressed: { backgroundColor: "rgba(255,255,255,0.04)" },
  points: { gap: 12, marginTop: 4 },
  point: { gap: 6 },
  body: { color: D.text, fontSize: 15, lineHeight: 21, fontWeight: "500" },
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
  move: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 36,
    paddingHorizontal: 8,
  },
  moveText: { color: D.text, fontSize: 13, fontWeight: "600" },
});
