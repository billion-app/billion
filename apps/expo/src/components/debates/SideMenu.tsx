/** The drawer behind the two-line button, as in Threads. */
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { SlideInLeft } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { GlyphName } from "../debate/glyphs";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { Glyph } from "../debate/glyphs";
import { D } from "../debate/kit";

export type Feed = "all" | "measure" | "bill" | "saved";

export interface MenuEntry {
  id: string;
  label: string;
  glyph: GlyphName;
  detail?: string;
  on?: boolean;
  onPress: () => void;
}

export function SideMenu({
  sections,
  onClose,
}: {
  sections: { title: string; entries: MenuEntry[] }[];
  onClose: () => void;
}) {
  const { t } = useAppTranslation();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.scrim}>
        <Animated.View
          entering={SlideInLeft.duration(240)}
          style={[s.drawer, { paddingTop: insets.top + 8 }]}
          accessibilityViewIsModal
        >
          <Text style={s.title} accessibilityRole="header">
            Trillion
          </Text>
          {sections.map((section) => (
            <View key={section.title}>
              <Text style={s.section}>{section.title}</Text>
              {section.entries.map((entry) => (
                <Pressable
                  key={entry.id}
                  onPress={() => {
                    onClose();
                    entry.onPress();
                  }}
                  style={({ pressed }) => [s.entry, pressed && s.pressed]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: !!entry.on }}
                  testID={`debates-menu-${entry.id}`}
                >
                  <Glyph name={entry.glyph} size={24} color={D.text} />
                  <Text style={s.label}>{entry.label}</Text>
                  {entry.on ? (
                    <Glyph name="checked" size={18} color={D.text} />
                  ) : entry.detail ? (
                    <Text style={s.detail}>{entry.detail}</Text>
                  ) : null}
                </Pressable>
              ))}
            </View>
          ))}
        </Animated.View>
        <Pressable
          style={s.outside}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t("debatesTab.cancel")}
        />
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  scrim: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: "rgba(0,0,0,0.6)",
  },
  drawer: { width: "80%", backgroundColor: D.bg, paddingHorizontal: 20 },
  outside: { flex: 1 },
  title: { color: D.text, fontSize: 26, fontWeight: "700" },
  section: { color: D.muted, fontSize: 14, marginTop: 24, marginBottom: 4 },
  entry: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 52,
  },
  label: { flex: 1, color: D.text, fontSize: 16, fontWeight: "600" },
  detail: { color: D.muted, fontSize: 14 },
  pressed: { opacity: 0.6 },
});
