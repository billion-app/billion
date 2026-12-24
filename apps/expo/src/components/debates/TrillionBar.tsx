/** Threads' bar: one slim glass pill of symbols, the current one filled. */
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { GlyphName } from "../debate/glyphs";
import { Glass } from "~/components/ui/Glass";
import { Glyph } from "../debate/glyphs";
import { D } from "../debate/kit";

export const TRILLION_BAR_CLEARANCE = 92;

export interface BarItem {
  id: string;
  label: string;
  glyph: GlyphName;
  on?: boolean;
  /** A red dot: something is waiting. */
  dot?: boolean;
  onPress: () => void;
}

export function TrillionBar({ items }: { items: BarItem[] }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      pointerEvents="box-none"
      style={[s.room, { paddingBottom: Math.max(insets.bottom - 8, 12) }]}
    >
      <Glass style={s.pill} panel>
        {items.map((item) => (
          <Pressable
            key={item.id}
            onPress={item.onPress}
            style={({ pressed }) => [
              s.item,
              item.on && s.itemOn,
              pressed && s.pressed,
            ]}
            accessibilityRole="tab"
            accessibilityState={{ selected: !!item.on }}
            accessibilityLabel={item.label}
            testID={`debates-bar-${item.id}`}
          >
            <Glyph
              name={item.glyph}
              size={28}
              color={D.text}
              filled={item.on}
            />
            {item.dot ? <View style={s.dot} /> : null}
          </Pressable>
        ))}
      </Glass>
    </View>
  );
}

const s = StyleSheet.create({
  room: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 24,
  },
  pill: {
    flexDirection: "row",
    height: 64,
    borderRadius: 32,
    padding: 5,
    overflow: "hidden",
  },
  item: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 27,
  },
  itemOn: { backgroundColor: "rgba(255,255,255,0.10)" },
  pressed: { opacity: 0.6 },
  dot: {
    position: "absolute",
    top: 12,
    right: "32%",
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: D.danger,
  },
});
