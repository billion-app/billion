import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import Animated from "react-native-reanimated";

import type { FlagProblem, PostFlag } from "@acme/validators";
import { MAX_NOTE_CHARS, MIN_FLAG_REASON_CHARS } from "@acme/validators";

import type { ShownProblem } from "./model/composer";
import type { Squiggle } from "./Squiggle";
import type { Author } from "./ui";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { FALLACY_NAME } from "~/i18n/app/debate-flags";
import { D, DebateSymbol, fadeIn, haptic, SYMBOL } from "./kit";
import { Avatar, Pill, useAuthorName } from "./ui";

const MARK = "exclamationmark.circle.fill";

function Mark({ size = 15 }: { size?: number }) {
  return <DebateSymbol name={MARK} size={size} color={D.owed} />;
}

export function flagSquiggles(
  text: string,
  flags: Pick<FlagProblem, "words">[],
): Squiggle[] {
  return flags.flatMap(({ words }) => {
    const start = words ? text.indexOf(words) : -1;
    return start >= 0 ? [{ start, end: start + words.length }] : [];
  });
}

function ProblemName({ problem }: { problem: FlagProblem }) {
  const { t } = useAppTranslation();
  return (
    <Text style={styles.nameLine} maxFontSizeMultiplier={1.6}>
      <Text style={styles.name}>{t(FALLACY_NAME[problem.fallacy])}</Text>
      {problem.words ? (
        <Text style={styles.words}>
          {"  ·  "}“{problem.words}”
        </Text>
      ) : null}
    </Text>
  );
}

export function ProblemNotes({
  open,
  answered,
  onAnswer,
}: {
  open: ShownProblem[];
  answered: ShownProblem[];
  onAnswer: (problem: ShownProblem) => void;
}) {
  const { t } = useAppTranslation();
  return (
    <View style={styles.notes} accessibilityLiveRegion="polite">
      {open.map((problem) => (
        <Animated.View
          key={problem.key}
          entering={fadeIn}
          style={[styles.note, problem.stale && styles.stale]}
          testID="debate-flag-note"
        >
          <View style={styles.markColumn}>
            <Mark />
          </View>
          <View style={styles.noteMain}>
            <ProblemName problem={problem} />
            <Text style={styles.line} maxFontSizeMultiplier={1.6}>
              {problem.line}
            </Text>
            <Pill
              label={t("debate.flag.answer")}
              accessibilityLabel={t("debate.flag.answerA11y", {
                name: t(FALLACY_NAME[problem.fallacy]),
              })}
              onPress={() => {
                haptic.tap();
                onAnswer(problem);
              }}
              style={styles.answerButton}
            />
          </View>
        </Animated.View>
      ))}
      {answered.length ? (
        <Pressable
          onPress={() => {
            haptic.tap();
            const [first] = answered;
            if (first) onAnswer(first);
          }}
          style={({ pressed }) => [
            styles.answeredRow,
            pressed && styles.pressed,
          ]}
          accessibilityRole="button"
          testID="debate-flag-answered"
        >
          <DebateSymbol name="checkmark.circle" size={14} color={D.secondary} />
          <Text style={styles.answeredText} maxFontSizeMultiplier={1.6}>
            {t("debate.flag.answeredCount", { count: answered.length })}
          </Text>
          <DebateSymbol name={SYMBOL.chevron} size={12} color={D.secondary} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function AnswerCard({
  problem,
  index,
  total,
  answer,
  hasNext,
  editable,
  onType,
  onEdit,
  onNext,
  onCancel,
}: {
  problem: ShownProblem;
  index: number;
  total: number;
  answer: string;
  hasNext: boolean;
  editable: boolean;
  onType: (answer: string) => void;
  onEdit: () => void;
  onNext: () => void;
  onCancel: () => void;
}) {
  const { t } = useAppTranslation();
  const short =
    answer.trim().length > 0 && answer.trim().length < MIN_FLAG_REASON_CHARS;
  return (
    <Animated.View
      entering={fadeIn}
      style={styles.card}
      testID="debate-flag-card"
    >
      <View style={styles.cardHead}>
        <View style={styles.markColumn}>
          <Mark />
        </View>
        <View style={styles.noteMain}>
          <Text
            style={[styles.nameLine, styles.name]}
            maxFontSizeMultiplier={1.6}
          >
            {t(FALLACY_NAME[problem.fallacy])}
          </Text>
          {problem.words ? (
            <Text
              style={[styles.nameLine, styles.words]}
              maxFontSizeMultiplier={1.6}
            >
              “{problem.words}”
            </Text>
          ) : null}
        </View>
        <Text style={styles.count} maxFontSizeMultiplier={1.4}>
          {t("debate.flag.nOfM", {
            n: String(index + 1),
            total: String(total),
          })}
        </Text>
      </View>
      <Text style={[styles.line, styles.cardLine]} maxFontSizeMultiplier={1.6}>
        {problem.line}
      </Text>
      <TextInput
        value={answer}
        onChangeText={onType}
        placeholder={t("debate.flag.placeholder")}
        placeholderTextColor={D.faint}
        multiline
        autoFocus
        maxLength={MAX_NOTE_CHARS}
        editable={editable}
        selectionColor={D.accent}
        style={styles.field}
        accessibilityLabel={t("debate.flag.fieldA11y", {
          name: t(FALLACY_NAME[problem.fallacy]),
        })}
        testID="debate-flag-answer"
      />
      {short ? (
        <Text style={styles.hint}>{t("debate.flag.tooShort")}</Text>
      ) : null}
      <View style={styles.cardActions}>
        <Pill
          label={t("debate.flag.edit")}
          onPress={() => {
            haptic.tap();
            onEdit();
          }}
        />
        <Pill
          label={t(hasNext ? "debate.flag.next" : "debate.flag.done")}
          onPress={() => {
            haptic.tap();
            onNext();
          }}
          style={styles.push}
        />
      </View>
      <Pressable
        onPress={onCancel}
        style={({ pressed }) => [styles.cancel, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityHint={t("debate.flag.cancelA11y")}
        testID="debate-flag-cancel"
      >
        <Text style={styles.cancelText} maxFontSizeMultiplier={1.4}>
          {t("debate.flag.cancel")}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

export function FlagFold({
  flags,
  author,
  open,
  onToggle,
}: {
  flags: PostFlag[];
  author: Author;
  open: boolean;
  onToggle: () => void;
}) {
  const { t } = useAppTranslation();
  const authorName = useAuthorName();
  const yours = author.kind === "person" && author.isYou;
  const name = authorName(author);
  const summary = t(
    yours ? "debate.flag.foldYou" : "debate.flag.fold",
    yours ? { count: flags.length } : { count: flags.length, name },
  );
  return (
    <View style={styles.fold}>
      <Pressable
        onPress={() => {
          haptic.tap();
          onToggle();
        }}
        hitSlop={{ top: 10, bottom: 10 }}
        style={({ pressed }) => [styles.foldRow, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={summary}
        accessibilityState={{ expanded: open }}
        testID="debate-flag-fold"
      >
        <Mark size={13} />
        <Text
          style={[styles.foldText, open && { color: D.text }]}
          numberOfLines={1}
          maxFontSizeMultiplier={1.8}
        >
          {summary}
        </Text>
        <DebateSymbol
          name={SYMBOL.chevron}
          size={10}
          color={open ? D.text : D.secondary}
          weight="semibold"
          style={open ? styles.chevronOpen : undefined}
        />
      </Pressable>
      {open ? (
        <Animated.View entering={fadeIn} style={styles.flagList}>
          {flags.map((flag) => (
            <View key={`${flag.fallacy}:${flag.words}`} style={styles.flag}>
              <ProblemName problem={flag} />
              <Text style={styles.line} maxFontSizeMultiplier={1.8}>
                {flag.line}
              </Text>
              <View style={styles.reply}>
                <Avatar author={author} size={18} />
                <Text style={styles.replyText} maxFontSizeMultiplier={1.8}>
                  <Text style={styles.replyName}>
                    {t("debate.flag.said", { name })}
                  </Text>{" "}
                  {flag.reason}
                </Text>
              </View>
            </View>
          ))}
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  notes: { gap: 16, marginTop: 10 },
  note: { flexDirection: "row", gap: 8 },
  stale: { opacity: 0.45 },
  markColumn: { paddingTop: 2 },
  noteMain: { flex: 1, minWidth: 0, gap: 3 },
  nameLine: { fontSize: 14, lineHeight: 19 },
  name: { color: D.owed, fontWeight: "700" },
  words: { color: D.muted, fontWeight: "400" },
  line: { color: D.soft, fontSize: 14, lineHeight: 20 },
  answerButton: { marginTop: 6, minHeight: 44, minWidth: 88 },
  answeredRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 44,
    alignSelf: "flex-start",
  },
  answeredText: { color: D.secondary, fontSize: 14 },
  pressed: { opacity: 0.6 },
  card: {
    marginTop: 12,
    padding: 14,
    borderRadius: 14,
    backgroundColor: D.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: D.edge,
  },
  cardHead: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  count: { color: D.muted, fontSize: 13, paddingTop: 1 },
  cardLine: { marginTop: 6 },
  field: {
    marginTop: 10,
    minHeight: 44,
    maxHeight: 110,
    paddingHorizontal: 12,
    paddingTop: 11,
    paddingBottom: 11,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#48484A",
    color: D.text,
    fontSize: 15,
    lineHeight: 20,
    textAlignVertical: "top",
  },
  hint: { color: D.muted, fontSize: 12, marginTop: 6 },
  cardActions: { flexDirection: "row", gap: 8, marginTop: 10 },
  push: { marginLeft: "auto" },
  cancel: {
    alignSelf: "center",
    minHeight: 44,
    paddingHorizontal: 16,
    justifyContent: "center",
    marginBottom: -8,
  },
  cancelText: { color: D.secondary, fontSize: 15 },
  fold: { marginTop: 10 },
  foldRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    maxWidth: "100%",
  },
  foldText: { color: D.secondary, fontSize: 13, flexShrink: 1 },
  chevronOpen: { transform: [{ rotate: "90deg" }] },
  flagList: {
    marginTop: 10,
    marginLeft: 6,
    paddingLeft: 12,
    borderLeftWidth: 2,
    borderLeftColor: "#3A3A3E",
    gap: 14,
  },
  flag: { gap: 3 },
  reply: { flexDirection: "row", gap: 7, marginTop: 4 },
  replyText: { flex: 1, color: D.text, fontSize: 14, lineHeight: 20 },
  replyName: { color: D.muted },
});
