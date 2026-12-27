/** Choosing first questions, the way a follow list works. Saving is real. */
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";

import type { MenuQuestion } from "./SideMenu";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { D, haptic } from "../debate/kit";
import { SubjectArt } from "../viz/SubjectArt";
import { rise } from "./StepFrame";

export function PickQuestions({ questions }: { questions: MenuQuestion[] }) {
  const { t } = useAppTranslation();
  return (
    <View style={s.list}>
      {questions.map((q, i) => (
        <Animated.View
          key={q.id}
          entering={rise(i + 2)}
          style={[s.row, i > 0 && s.divided]}
        >
          <SubjectArt subject={q.subject} seed={q.id} style={s.art} />
          <View style={s.words}>
            <Text style={s.label} maxFontSizeMultiplier={1.4}>
              {q.label}
            </Text>
            <Text
              style={s.detail}
              numberOfLines={2}
              maxFontSizeMultiplier={1.4}
            >
              {q.detail}
            </Text>
          </View>
          <Pressable
            onPress={() => {
              haptic.tap();
              q.onSave();
            }}
            hitSlop={8}
            style={[s.save, q.saved && s.saved]}
            accessibilityRole="button"
            accessibilityState={{ selected: q.saved }}
            accessibilityLabel={`${t("trillionWelcome.save")}, ${q.label}`}
          >
            <Text
              style={[s.saveText, q.saved && s.savedText]}
              maxFontSizeMultiplier={1.3}
            >
              {t(q.saved ? "trillionWelcome.saved" : "trillionWelcome.save")}
            </Text>
          </Pressable>
        </Animated.View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  list: { flexGrow: 1, justifyContent: "center" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
  },
  divided: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: D.line },
  art: { width: 44, height: 44, borderRadius: 22, overflow: "hidden" },
  words: { flex: 1, gap: 2 },
  label: { color: D.text, fontSize: 16, fontWeight: "700" },
  detail: { color: D.text, fontSize: 15, lineHeight: 20 },
  save: {
    minWidth: 80,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: "center",
    borderWidth: 1,
    borderColor: D.text,
    backgroundColor: D.text,
  },
  saved: { backgroundColor: "transparent", borderColor: D.line },
  saveText: { color: "#000000", fontSize: 14, fontWeight: "700" },
  savedText: { color: D.muted },
});
