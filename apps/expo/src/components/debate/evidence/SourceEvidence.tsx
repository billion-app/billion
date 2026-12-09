import { StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import * as WebBrowser from "expo-web-browser";

import type { SourceQuote } from "@acme/validators";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { getBaseUrl } from "~/utils/base-url";
import { D, DebateSymbol, haptic, PressScale, SYMBOL } from "../kit";
import { Chip } from "../ui";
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
  const label =
    source.label || (source.url ? new URL(source.url).hostname : "");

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
          {/* The crop rarely lands between lines of text, so the image fades
              into the card instead of ending mid-glyph. */}
          <LinearGradient
            pointerEvents="none"
            colors={["rgba(28,28,30,0)", D.card, D.card]}
            locations={[0, 0.7, 1]}
            style={styles.shotFade}
          />
        </PressScale>
      ) : null}

      {label ? <Text style={styles.label}>{label}</Text> : null}

      {source.url ||
      view.savedCopyPath ||
      (screenshotUrl && !showScreenshot) ? (
        <View style={styles.links}>
          {source.url ? (
            <Chip
              label={t("evidence.openPage")}
              accessibilityLabel={t("evidence.openSource", { label })}
              onPress={() => source.url && open(source.url)}
            />
          ) : null}
          {view.savedCopyPath ? (
            <Chip
              label={t("evidence.savedCopy")}
              accessibilityLabel={t("evidence.savedCopyA11y")}
              onPress={() =>
                view.savedCopyPath && open(hosted(view.savedCopyPath))
              }
            />
          ) : null}
          {screenshotUrl && !showScreenshot ? (
            <Chip
              label={t("evidence.screenshot")}
              accessibilityLabel={t("evidence.screenshotA11y")}
              onPress={() => open(screenshotUrl)}
            />
          ) : null}
        </View>
      ) : null}

      {source.via === "screenshot" ? (
        <View style={styles.via}>
          <DebateSymbol name={SYMBOL.source} color={D.faint} size={12} />
          <Text style={styles.viaText}>{t("evidence.readFromScreenshot")}</Text>
        </View>
      ) : null}
    </View>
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
    height: 128,
    borderRadius: 8,
    overflow: "hidden",
    backgroundColor: D.button,
  },
  // Opaque only for its last few points, enough to hide a scrap of glyph
  // without leaving an empty band under the picture.
  shotFade: { position: "absolute", left: 0, right: 0, bottom: 0, height: 64 },
  label: { color: D.secondary, fontSize: 13, lineHeight: 18 },
  links: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  via: { flexDirection: "row", alignItems: "center", gap: 4 },
  viaText: { color: D.faint, fontSize: 12 },
});
