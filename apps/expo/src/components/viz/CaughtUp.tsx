/**
 * The end of the day's list: a place to stop. The sun sets on a checked-off
 * page, and older stories wait behind a button instead of arriving by
 * themselves.
 */
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";

import { Icon } from "~/components/ui/Icon";
import { accent } from "~/design/accent";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestPalette as P, sf } from "~/styles";

function Sunset() {
  return (
    <Svg width={220} height={118} viewBox="0 0 220 118" accessible={false}>
      <G stroke={accent.partner} strokeWidth={4} strokeLinecap="round">
        <Path d="M110 6v12M52 24l9 10M168 24l-9 10M26 66l13 3M194 66l-13 3" />
      </G>
      <Path d="M54 90a56 56 0 0 1 112 0z" fill={accent.main} />
      <Path
        d="M110 34a56 56 0 0 1 56 56h-26c0-26-12-46-30-56z"
        fill={accent.partner}
      />
      <Circle cx={110} cy={66} r={17} fill="#000000" />
      <Path
        d="m102 66 6 6 11-12"
        fill="none"
        stroke={accent.main}
        strokeWidth={4.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* the hills it sets behind */}
      <Path
        d="M0 96c30-16 58-12 84-4 34 10 68-14 136 0v8q-110 24-220 0z"
        fill="#2F5527"
      />
      <Path
        d="M12 107c46-10 88 5 128-1 32-4 52-4 68-1q-94 18-196 2z"
        fill="#25461F"
      />
      <G fill={accent.pale}>
        <Rect x={14} y={20} width={3} height={3} rx={1.5} />
        <Rect x={200} y={28} width={3} height={3} rx={1.5} />
        <Rect x={78} y={8} width={2} height={2} rx={1} />
      </G>
    </Svg>
  );
}

export function CaughtUp({
  onOlder,
  loading,
  onTop,
}: {
  /** Left out when there is nothing older. */
  onOlder?: () => void;
  loading: boolean;
  onTop: () => void;
}) {
  const { t } = useAppTranslation();
  return (
    <View style={s.root}>
      <Sunset />
      <Text style={s.title} accessibilityRole="header">
        {t("caughtUp.title")}
      </Text>
      <Text style={s.body}>{t("caughtUp.body")}</Text>
      <TouchableOpacity
        style={s.top}
        activeOpacity={0.85}
        onPress={onTop}
        accessibilityRole="button"
      >
        <Icon name="arrowUp" size={18} color="#000000" />
        <Text style={s.topText}>{t("caughtUp.top")}</Text>
      </TouchableOpacity>
      {loading ? (
        <ActivityIndicator
          color={P.quiet}
          style={s.older}
          accessibilityLabel={t("Loading more articles")}
        />
      ) : onOlder ? (
        <TouchableOpacity
          style={s.older}
          onPress={onOlder}
          accessibilityRole="button"
        >
          <Text style={s.olderText}>{t("caughtUp.older")}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  root: { alignItems: "center", paddingTop: 40, paddingHorizontal: 20, gap: 8 },
  title: {
    ...sf.heavy,
    marginTop: 14,
    fontSize: 28,
    lineHeight: 33,
    letterSpacing: -0.7,
    textAlign: "center",
    color: P.inkOnNight,
  },
  body: { ...sf.regular, fontSize: 17, textAlign: "center", color: P.quiet },
  top: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 50,
    marginTop: 14,
    paddingHorizontal: 24,
    borderRadius: 25,
    backgroundColor: P.spark,
  },
  topText: { ...sf.heavy, fontSize: 17, color: "#000000" },
  older: { minHeight: 44, justifyContent: "center" },
  olderText: { ...sf.bold, fontSize: 16, color: P.spark },
});
