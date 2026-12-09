import { Pressable, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import * as WebBrowser from "expo-web-browser";

import type { SourceQuote } from "@acme/validators";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { getBaseUrl } from "~/utils/base-url";
import { D, DebateSymbol, haptic, PressScale, SYMBOL } from "../kit";
import { evidenceView } from "./evidence-view";

/**
 * A quoted source inside a post: the verbatim words, where they came from,
 * and what Billion could establish about them (owner, Dec 9). Readers can
 * open the page, Billion's saved copy of it, and the screenshot.
 */
export function SourceEvidence({ source }: { source: SourceQuote }) {
  const { t, language } = useAppTranslation();
  const view = evidenceView(source);
  const open = (url: string) => {
    haptic.tap();
    void WebBrowser.openBrowserAsync(url, {
      presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
    });
  };
  const hosted = (path: string) => `${getBaseUrl()}${path}?lang=${language}`;
  const screenshotUrl = view.screenshotPath && hosted(view.screenshotPath);
  const showScreenshot = source.check === "unchecked" && screenshotUrl;

  return (
    <View style={styles.card}>
      <Text style={styles.quote} selectable>
        “{source.text}”
      </Text>

      <View style={styles.state} accessible accessibilityRole="text">
        <DebateSymbol name={view.symbol} color={D.muted} size={15} />
        <Text style={styles.stateText}>{t(view.state)}</Text>
      </View>

      {showScreenshot ? (
        <PressScale
          accessibilityRole="imagebutton"
          accessibilityLabel={t("evidence.screenshotA11y")}
          onPress={() => open(screenshotUrl)}
          style={styles.shot}
        >
          <Image
            source={{ uri: screenshotUrl }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            contentPosition="top"
            transition={180}
            accessibilityIgnoresInvertColors
          />
        </PressScale>
      ) : null}

      <View style={styles.links}>
        {source.url ? (
          <Link
            label={`${source.label || new URL(source.url).hostname} ›`}
            a11y={t("evidence.openSource", { label: source.label })}
            onPress={() => source.url && open(source.url)}
          />
        ) : source.label ? (
          <Text style={styles.link}>{source.label}</Text>
        ) : null}
        {view.savedCopyPath ? (
          <Link
            label={`${t("evidence.savedCopy")} ›`}
            a11y={t("evidence.savedCopyA11y")}
            onPress={() =>
              view.savedCopyPath && open(hosted(view.savedCopyPath))
            }
          />
        ) : null}
        {screenshotUrl && !showScreenshot ? (
          <Link
            label={`${t("evidence.screenshot")} ›`}
            a11y={t("evidence.screenshotA11y")}
            onPress={() => open(screenshotUrl)}
          />
        ) : null}
      </View>

      {source.via === "screenshot" ? (
        <View style={styles.via}>
          <DebateSymbol name={SYMBOL.source} color={D.faint} size={12} />
          <Text style={styles.viaText}>{t("evidence.readFromScreenshot")}</Text>
        </View>
      ) : null}
    </View>
  );
}

function Link({
  label,
  a11y,
  onPress,
}: {
  label: string;
  a11y: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={a11y}
      onPress={onPress}
      hitSlop={8}
    >
      <Text style={styles.link}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 10,
    padding: 12,
    borderRadius: 12,
    backgroundColor: D.card,
    gap: 8,
  },
  quote: { color: D.text, fontSize: 15, lineHeight: 21 },
  state: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
  stateText: { flex: 1, color: D.muted, fontSize: 13, lineHeight: 18 },
  shot: {
    height: 140,
    borderRadius: 8,
    overflow: "hidden",
    backgroundColor: D.button,
  },
  links: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 14,
    rowGap: 6,
  },
  link: { color: D.muted, fontSize: 13, fontWeight: "500" },
  via: { flexDirection: "row", alignItems: "center", gap: 4 },
  viaText: { color: D.faint, fontSize: 12 },
});
