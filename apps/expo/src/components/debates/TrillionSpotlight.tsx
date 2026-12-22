import { useEffect, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path, Rect } from "react-native-svg";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { expandTabBar } from "~/hooks/useTabBarMinimize";
import { sf, TAB_BAR_CLEARANCE } from "~/styles";
import { D, PressScale } from "../debate/kit";
import { tabTargets } from "../ui/tab-targets";

interface Hole {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A rounded rectangle, drawn as a path so it can be cut out of another. */
function pill({ x, y, width, height }: Hole) {
  const r = height / 2;
  return `M${x + r} ${y}H${x + width - r}A${r} ${r} 0 0 1 ${x + width - r} ${y + height}H${x + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
}

export function TrillionSpotlight({
  onTry,
  onOpenTab,
  onLater,
}: {
  onTry: () => void;
  onOpenTab: () => void;
  onLater: () => void;
}) {
  const { t } = useAppTranslation();
  const screen = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [hole, setHole] = useState<Hole | null>(null);

  useEffect(() => {
    expandTabBar();
    const frame = requestAnimationFrame(() => {
      tabTargets.get("debates")?.measureInWindow((x, y, width, height) => {
        if (width && height) setHole({ x, y, width, height });
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [screen.width, screen.height]);

  const bottom = hole
    ? screen.height - hole.y + 18
    : TAB_BAR_CLEARANCE + insets.bottom;

  return (
    <View style={s.screen} accessibilityViewIsModal testID="trillion-spotlight">
      <Svg width={screen.width} height={screen.height} style={s.dim}>
        <Path
          d={`M0 0H${screen.width}V${screen.height}H0Z${hole ? pill(hole) : ""}`}
          fill="#000000"
          fillOpacity={0.8}
          fillRule="evenodd"
        />
        {hole ? (
          <Rect
            x={hole.x}
            y={hole.y}
            width={hole.width}
            height={hole.height}
            rx={hole.height / 2}
            fill="none"
            stroke={D.accent}
            strokeWidth={2}
          />
        ) : null}
      </Svg>

      <View style={[s.card, { bottom }]}>
        <Text
          style={s.title}
          accessibilityRole="header"
          maxFontSizeMultiplier={1.4}
        >
          {t("trillionSpotlight.title")}
        </Text>
        <Text style={s.body} maxFontSizeMultiplier={1.5}>
          {t("trillionSpotlight.body")}
        </Text>
        <View style={s.buttons}>
          <PressScale
            style={[s.button, s.primary]}
            onPress={onTry}
            accessibilityRole="button"
            testID="trillion-spotlight-try"
          >
            <Text style={s.primaryText} maxFontSizeMultiplier={1.4}>
              {t("trillionSpotlight.try")}
            </Text>
          </PressScale>
          <PressScale
            style={s.button}
            onPress={onLater}
            accessibilityRole="button"
            testID="trillion-spotlight-later"
          >
            <Text style={s.laterText} maxFontSizeMultiplier={1.4}>
              {t("trillionSpotlight.later")}
            </Text>
          </PressScale>
        </View>
        {hole ? (
          <View
            style={[s.pointer, { left: hole.x + hole.width / 2 - 20 - 8 }]}
          />
        ) : null}
      </View>

      {hole ? (
        <Pressable
          style={[
            s.target,
            {
              left: hole.x,
              top: hole.y,
              width: hole.width,
              height: hole.height,
            },
          ]}
          onPress={onOpenTab}
          accessibilityRole="button"
          accessibilityLabel={t("trillionSpotlight.title")}
          testID="trillion-spotlight-tab"
        />
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1 },
  dim: { position: "absolute", left: 0, top: 0 },
  card: {
    position: "absolute",
    left: 20,
    right: 20,
    padding: 18,
    gap: 8,
    borderRadius: 18,
    borderCurve: "continuous",
    backgroundColor: D.card,
  },
  title: { ...sf.heavy, color: D.text, fontSize: 20, letterSpacing: -0.4 },
  body: { color: D.soft, fontSize: 16, lineHeight: 22 },
  buttons: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 6 },
  button: {
    minHeight: 44,
    borderRadius: 22,
    paddingHorizontal: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: D.button,
  },
  primary: { backgroundColor: D.accent },
  primaryText: { color: D.onAccent, fontSize: 16, fontWeight: "700" },
  laterText: { color: D.text, fontSize: 16, fontWeight: "600" },
  pointer: {
    position: "absolute",
    bottom: -7,
    width: 16,
    height: 16,
    borderRadius: 3,
    backgroundColor: D.card,
    transform: [{ rotate: "45deg" }],
  },
  target: { position: "absolute" },
});
