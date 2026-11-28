/**
 * Screen header with optional large title.
 */
import type { ReactNode } from "react";
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";

import { LanguageButton } from "~/components/LanguageButton";
import { useLanguage } from "~/hooks/useLanguage";
import {
  BillReaderSpace,
  DigestHair,
  DigestSpace,
  DigestPalette as P,
  BillReaderPalette as R,
  sf,
} from "~/styles";
import { Glass } from "./Glass";
import { Icon } from "./Icon";

/** Height of the compact bar, for content that scrolls beneath it. */
export function navHeaderHeight(insetTop: number) {
  return insetTop + 4 + 48 + 10;
}

export function NavHeader({
  title,
  onBack,
  action,
  large,
  tone = "dark",
  languageControl = true,
  compact = false,
  floating = false,
}: {
  title: string;
  onBack?: () => void;
  action?: ReactNode;
  large?: boolean;
  tone?: "dark" | "paper" | "reader";
  languageControl?: boolean;
  /** Reading toolbar: actions only, with the story title in the page. */
  compact?: boolean;
  /** Sits over the page so a story's picture can run to the top edge. */
  floating?: boolean;
}) {
  const { t: tr } = useLanguage();
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  const paper = tone === "paper";
  const foreground = paper ? P.ink : tone === "reader" ? R.text : P.inkOnNight;

  return (
    <View
      style={[
        s.wrap,
        paper
          ? s.paperWrap
          : tone === "reader"
            ? {
                backgroundColor: R.canvas,
                paddingHorizontal: BillReaderSpace.page,
              }
            : s.darkWrap,
        { paddingTop: insets.top + 4 },
        floating && s.floating,
      ]}
      pointerEvents={floating ? "box-none" : "auto"}
    >
      {floating ? (
        // Keeps the clock and controls legible over any picture or text.
        <LinearGradient
          colors={["rgba(0,0,0,0.92)", "rgba(0,0,0,0.72)", "rgba(0,0,0,0)"]}
          locations={[0, 0.6, 1]}
          style={[s.scrim, { height: insets.top + 88 }]}
          pointerEvents="none"
        />
      ) : null}
      <View style={s.row}>
        {onBack ? (
          <TouchableOpacity
            onPress={onBack}
            activeOpacity={0.7}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={tr("common.goBack")}
          >
            <Glass style={[s.backBtn, paper && s.paperControl]}>
              <Icon name="chevL" size={24} color={foreground} />
            </Glass>
          </TouchableOpacity>
        ) : (
          <View style={s.spacer} />
        )}
        {languageControl || action ? (
          <Glass style={[s.action, paper && s.paperControl]}>
            {languageControl && <LanguageButton compact tone={tone} />}
            {action}
          </Glass>
        ) : null}
      </View>
      {!compact && (
        <Text
          key={fontScale}
          accessibilityRole="header"
          maxFontSizeMultiplier={1.4}
          style={[large ? s.large : s.title, { color: foreground }]}
        >
          {title}
        </Text>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: {
    paddingHorizontal: DigestSpace.screenPadX,
    paddingBottom: 10,
  },
  darkWrap: { backgroundColor: P.canvas },
  paperWrap: { backgroundColor: P.paper },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 48,
  },
  backBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  floating: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    backgroundColor: "transparent",
  },
  scrim: { position: "absolute", top: 0, left: 0, right: 0 },
  paperControl: { backgroundColor: DigestHair.inkFaint },
  spacer: { width: 48 },
  title: {
    ...sf.semibold,
    fontSize: 15,
    lineHeight: 20,
    marginTop: 12,
    paddingHorizontal: 4,
    opacity: 0.72,
  },
  action: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 2,
    minHeight: 48,
    minWidth: 48,
    paddingHorizontal: 2,
    borderRadius: 24,
  },
  large: {
    ...sf.heavy,
    fontSize: 34,
    marginTop: 12,
    lineHeight: 39,
    letterSpacing: -0.9,
    paddingHorizontal: 4,
  },
});
