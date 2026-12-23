import { useState } from "react";
import { PixelRatio, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import * as WebBrowser from "expo-web-browser";

import type { SourceQuote } from "@acme/validators";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { getBaseUrl } from "~/utils/base-url";
import { D, DebateSymbol, haptic, PressScale, Unfold, VERB } from "../kit";
import { Chip } from "../ui";
import { evidenceView } from "./evidence-view";

/**
 * A quoted source inside a post: the verbatim words, where they came from,
 * and what Billion could establish about them. Opening the page, Billion's
 * saved copy of it and the screenshot is rare, so those links fold behind the
 * source row, which always shows when Billion read the page.
 */
export function SourceEvidence({ source }: { source: SourceQuote }) {
  const { t, language, formatDate } = useAppTranslation();
  const view = evidenceView(source);
  const [open_, setOpen] = useState(false);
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
  const when = view.when.at
    ? // A date split across two lines reads as two facts.
      t(view.when.text, { date: formatDate(view.when.at) }).replace(
        / /g,
        "\u00A0",
      )
    : "";
  const hasLinks = [
    source.url,
    view.savedCopyPath,
    screenshotUrl && !showScreenshot,
  ].some(Boolean);
  const rowText = [
    label,
    when,
    source.via === "screenshot" ? t("evidence.readFromScreenshot") : "",
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <View style={styles.card}>
      <Text style={styles.quote} selectable>
        “{source.text}”
      </Text>

      <View style={styles.state} accessible accessibilityRole="text">
        <View style={styles.stateIcon}>
          <DebateSymbol
            name={view.symbol}
            color={view.verified ? VERB.back_up.color : D.muted}
            size={view.verified ? 16 : 15}
          />
        </View>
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

      <View>
        {rowText ? (
          hasLinks ? (
            <PressScale
              accessibilityRole="button"
              accessibilityLabel={t("evidence.sourceRowA11y", {
                label,
                when,
              })}
              accessibilityState={{ expanded: open_ }}
              onPress={() => {
                haptic.tap();
                setOpen((was) => !was);
              }}
              scaleTo={0.99}
              style={styles.sourceRow}
              hitSlop={{ top: 6, bottom: 6 }}
            >
              <Text style={styles.label} maxFontSizeMultiplier={1.6}>
                {rowText}
              </Text>
              <DebateSymbol
                name={open_ ? "chevron.up" : "chevron.down"}
                size={10}
                weight="semibold"
                color={D.secondary}
                style={styles.chevron}
              />
            </PressScale>
          ) : (
            <Text style={styles.label}>{rowText}</Text>
          )
        ) : null}

        {hasLinks ? (
          <Unfold open={open_}>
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
          </Unfold>
        ) : null}
      </View>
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
  sourceRow: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
  chevron: { marginTop: 4 },
  quote: { color: D.text, fontSize: 15, lineHeight: 21 },
  state: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
  // As tall as the text's first line, so the icon stays level with it when
  // Dynamic Type makes the line taller.
  stateIcon: {
    height: 18 * PixelRatio.getFontScale(),
    justifyContent: "center",
  },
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
  label: { flexShrink: 1, color: D.secondary, fontSize: 13, lineHeight: 18 },
  links: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingTop: 8 },
});
