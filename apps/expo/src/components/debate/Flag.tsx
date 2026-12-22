import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import Animated from "react-native-reanimated";

import type { Fallacy, PostFlag } from "@acme/validators";
import { MAX_NOTE_CHARS } from "@acme/validators";

import type { Author } from "./ui";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { FALLACY_NAME } from "~/i18n/app/debate-flags";
import { D, DebateSymbol, fadeIn, haptic, SYMBOL } from "./kit";
import { M, Pill, useAuthorName } from "./ui";

const FLAG_SYMBOL = "flag";

/** Billion's flag on the draft, docked above the toolbar. */
export function FlagCard({
  flag,
  stale,
  reason,
  editable,
  onEdit,
  onAnswer,
  onReason,
}: {
  flag: { fallacy: Fallacy; line: string };
  stale: boolean;
  reason: string | null;
  editable: boolean;
  onEdit: () => void;
  onAnswer: () => void;
  onReason: (reason: string) => void;
}) {
  const { t } = useAppTranslation();
  const name = t(FALLACY_NAME[flag.fallacy]);
  return (
    <Animated.View
      entering={fadeIn}
      style={styles.card}
      accessibilityLiveRegion="polite"
      testID="debate-flag-card"
    >
      <View
        style={stale && styles.stale}
        accessible
        accessibilityLabel={t("debate.flag.composeA11y", {
          name,
          line: flag.line,
        })}
      >
        <View style={styles.nameRow}>
          <DebateSymbol name={FLAG_SYMBOL} size={13} color={D.owed} />
          <Text style={styles.name} maxFontSizeMultiplier={1.6}>
            {name}
          </Text>
        </View>
        <Text style={styles.line} maxFontSizeMultiplier={1.6}>
          {capitalized(flag.line)}
        </Text>
      </View>
      {stale ? (
        <Text style={styles.note}>{t("debate.flag.checking")}</Text>
      ) : reason === null ? (
        <>
          <View style={styles.actions}>
            <Pill
              label={t("debate.flag.edit")}
              onPress={() => {
                haptic.tap();
                onEdit();
              }}
            />
            <Pill
              label={t("debate.flag.answer")}
              onPress={() => {
                haptic.tap();
                onAnswer();
              }}
            />
          </View>
          <Text style={styles.note}>{t("debate.flag.never")}</Text>
        </>
      ) : (
        <Animated.View entering={fadeIn} style={styles.reason}>
          <Text style={styles.reasonLabel}>{t("debate.flag.reasonLabel")}</Text>
          <TextInput
            value={reason}
            onChangeText={onReason}
            placeholder={t("debate.flag.reasonPlaceholder")}
            placeholderTextColor={D.faint}
            multiline
            autoFocus
            maxLength={MAX_NOTE_CHARS}
            editable={editable}
            selectionColor={D.accent}
            style={styles.reasonInput}
            accessibilityLabel={t("debate.flag.reasonLabel")}
            testID="debate-flag-reason"
          />
          <Text style={styles.note}>{t("debate.flag.reasonHint")}</Text>
        </Animated.View>
      )}
    </Animated.View>
  );
}

/** Under a post sent past a flag: Billion's line and the writer's reason, so a reader judges both. */
export function FlagNote({ flag, author }: { flag: PostFlag; author: Author }) {
  const { t } = useAppTranslation();
  const authorName = useAuthorName();
  const [open, setOpen] = useState(false);
  const yours = author.kind === "person" && author.isYou;
  return (
    <View style={styles.note_}>
      <Pressable
        onPress={() => {
          haptic.tap();
          setOpen((was) => !was);
        }}
        hitSlop={{ top: 8, bottom: 8 }}
        style={({ pressed }) => [styles.noteRow, pressed && { opacity: 0.6 }]}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityHint={t(
          open ? "debate.flag.hideA11y" : "debate.flag.showA11y",
        )}
        testID="debate-flag-note"
      >
        <DebateSymbol name={FLAG_SYMBOL} size={12} color={D.secondary} />
        <Text style={styles.noteText} maxFontSizeMultiplier={1.8}>
          {t("debate.flag.row", { name: t(FALLACY_NAME[flag.fallacy]) })}
        </Text>
        <DebateSymbol
          name={SYMBOL.chevron}
          size={10}
          color={D.secondary}
          weight="semibold"
          style={open ? styles.chevronOpen : undefined}
        />
      </Pressable>
      {open ? (
        <Animated.View entering={fadeIn} style={styles.opened}>
          <Text style={styles.openLine} maxFontSizeMultiplier={1.8}>
            {capitalized(flag.line)}
          </Text>
          <Text style={styles.answerBy}>
            {yours
              ? t("debate.flag.youAnswered")
              : t("debate.flag.answerBy", { name: authorName(author) })}
          </Text>
          <View style={styles.answer}>
            <Text style={styles.answerText} maxFontSizeMultiplier={1.8}>
              {flag.reason}
            </Text>
          </View>
        </Animated.View>
      ) : null}
    </View>
  );
}

const capitalized = (line: string) =>
  line.charAt(0).toLocaleUpperCase() + line.slice(1);

const styles = StyleSheet.create({
  card: {
    gap: 8,
    paddingHorizontal: M,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: D.hair,
    backgroundColor: D.sheet,
  },
  stale: { opacity: 0.5 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  name: { color: D.owed, fontSize: 14, fontWeight: "600" },
  line: { color: D.text, fontSize: 15, lineHeight: 21, marginTop: 2 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  note: { color: D.muted, fontSize: 12, lineHeight: 16 },
  reason: { gap: 6 },
  reasonLabel: { color: D.soft, fontSize: 13, fontWeight: "500" },
  reasonInput: {
    color: D.text,
    fontSize: 15,
    lineHeight: 20,
    minHeight: 44,
    maxHeight: 110,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 10,
    borderRadius: 12,
    backgroundColor: D.card,
    textAlignVertical: "top",
  },
  note_: { marginTop: 8 },
  noteRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
  },
  noteText: { color: D.secondary, fontSize: 13 },
  chevronOpen: { transform: [{ rotate: "90deg" }] },
  opened: { marginTop: 6, gap: 4 },
  openLine: { color: D.text, fontSize: 14, lineHeight: 20 },
  answerBy: { color: D.soft, fontSize: 13, marginTop: 4 },
  answer: {
    borderLeftWidth: 1.5,
    borderLeftColor: D.edge,
    paddingLeft: 10,
  },
  answerText: { color: D.text, fontSize: 14, lineHeight: 20 },
});
