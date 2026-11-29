/**
 * A story card the way iOS treats one: a tap zooms the card open into the
 * article, and pressing and holding lifts a preview with save and share.
 *
 * The preview is its own small view, so peeking never counts as reading.
 */
import type { Href } from "expo-router";
import type { ReactNode } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { Link } from "expo-router";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { useLanguage } from "~/hooks/useLanguage";
import { isSaveable, useSavedContent } from "~/hooks/useSavedContent";
import { DigestPalette as P, sf } from "~/styles";
import { shareContentLink } from "~/utils/share";

export function StoryLink({
  id,
  type,
  title,
  kicker,
  art,
  frame,
  style,
  accessibilityLabel,
  children,
}: {
  id: string;
  type: string;
  title: string;
  /** The line above the title in the preview. */
  kicker: string;
  /** The card's picture, drawn large in the preview. */
  art: ReactNode;
  /**
   * Where the card sits and how wide it is. The link's native wrappers are
   * what the parent lays out, so size has to be set outside them.
   */
  frame?: StyleProp<ViewStyle>;
  style: StyleProp<ViewStyle>;
  accessibilityLabel: string;
  children: ReactNode;
}) {
  const { language } = useAppTranslation();
  const { t } = useLanguage();
  const { width } = useWindowDimensions();
  const { isSaved, toggleSave } = useSavedContent();
  const saved = isSaved(id);
  const href = { pathname: "/article-detail", params: { id } } as Href;

  return (
    <View style={frame}>
      <Link href={href} asChild>
        <Link.Trigger withAppleZoom>
          <Pressable
            style={StyleSheet.flatten(style)}
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel}
          >
            {children}
          </Pressable>
        </Link.Trigger>
        <Link.Preview style={{ width: width - 40, height: 420 }}>
          <View style={s.preview}>
            <View style={s.art}>{art}</View>
            <View style={s.words}>
              <Text style={s.kicker} numberOfLines={1}>
                {kicker}
              </Text>
              <Text style={s.title} numberOfLines={4}>
                {title}
              </Text>
            </View>
          </View>
        </Link.Preview>
        <Link.Menu>
          {isSaveable(type) ? (
            <Link.MenuAction
              icon={saved ? "bookmark.fill" : "bookmark"}
              onPress={() => toggleSave({ id, type, title })}
            >
              {t(saved ? "article.unsave" : "article.save")}
            </Link.MenuAction>
          ) : null}
          <Link.MenuAction
            icon="square.and.arrow.up"
            onPress={() =>
              void shareContentLink({
                contentId: id,
                contentType: type,
                title,
                language,
                surface: "card_menu",
              })
            }
          >
            {t("article.share")}
          </Link.MenuAction>
        </Link.Menu>
      </Link>
    </View>
  );
}

const s = StyleSheet.create({
  preview: { flex: 1, backgroundColor: "#000000" },
  art: { flex: 1, overflow: "hidden" },
  words: { padding: 20, gap: 6 },
  kicker: { ...sf.heavy, fontSize: 15, color: P.spark },
  title: {
    ...sf.heavy,
    fontSize: 24,
    lineHeight: 29,
    letterSpacing: -0.6,
    color: P.inkOnNight,
  },
});
