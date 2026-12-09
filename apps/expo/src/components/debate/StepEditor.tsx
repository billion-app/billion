/**
 * Adding one step to a new argument: write it, or use another debate. A used
 * debate shows the exact sentence the step will read and asks why it applies
 * here (P9).
 */
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import Animated from "react-native-reanimated";
import { useQuery } from "@tanstack/react-query";

import { MAX_POST_CHARS } from "@acme/validators";

import type { StepDraft } from "./model/composer";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { trpc } from "~/utils/api";
import { D, DebateSymbol, fadeIn, haptic, SYMBOL } from "./kit";
import { Pill } from "./ui";

type Mode = "text" | "debate";

export function StepEditor({
  existing,
  debateId,
  onAdd,
  onCancel,
}: {
  existing: readonly StepDraft[];
  debateId: string;
  onAdd: (step: StepDraft) => void;
  onCancel: () => void;
}) {
  const { t } = useAppTranslation();
  const [mode, setMode] = useState<Mode>("text");
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<{ id: string; question: string } | null>(
    null,
  );
  const [reason, setReason] = useState("");
  const n = String(existing.length + 1);

  useEffect(() => {
    const id = setTimeout(() => setQuery(search.trim()), 250);
    return () => clearTimeout(id);
  }, [search]);
  const results = useQuery({
    ...trpc.debate.searchDebates.queryOptions({ q: query }),
    enabled: mode === "debate",
    placeholderData: (previous) => previous,
  });
  const choices = (results.data ?? []).filter((d) => d.id !== debateId);

  const ready =
    mode === "text"
      ? text.trim().length >= 2
      : !!picked && reason.trim().length >= 2;

  return (
    <Animated.View entering={fadeIn} style={styles.card}>
      <View style={styles.top}>
        <View style={styles.segment} accessibilityRole="tablist">
          {(["text", "debate"] as const).map((m) => (
            <Pressable
              key={m}
              onPress={() => {
                haptic.tap();
                setMode(m);
              }}
              style={[styles.segmentItem, mode === m && styles.segmentOn]}
              accessibilityRole="tab"
              accessibilityState={{ selected: mode === m }}
            >
              <Text
                style={[styles.segmentText, mode === m && styles.segmentTextOn]}
                numberOfLines={1}
              >
                {m === "text"
                  ? t("debate.compose.steps.write")
                  : t("debate.compose.steps.useDebate")}
              </Text>
            </Pressable>
          ))}
        </View>
        <Pressable
          onPress={onCancel}
          style={styles.close}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={t("debate.compose.steps.discard")}
        >
          <DebateSymbol name={SYMBOL.close} size={13} color={D.secondary} />
        </Pressable>
      </View>

      {mode === "text" ? (
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={t("debate.compose.steps.textPlaceholder")}
          placeholderTextColor={D.faint}
          multiline
          autoFocus
          maxLength={MAX_POST_CHARS}
          selectionColor={D.accent}
          style={styles.field}
        />
      ) : (
        <View>
          <View style={styles.search}>
            <DebateSymbol name="magnifyingglass" size={14} color={D.muted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder={t("debate.compose.steps.search")}
              placeholderTextColor={D.faint}
              selectionColor={D.accent}
              style={styles.searchInput}
              autoFocus
              returnKeyType="search"
              accessibilityLabel={t("debate.compose.steps.search")}
            />
          </View>
          <View style={styles.results}>
            {choices.length ? (
              choices.slice(0, 6).map((d) => {
                const on = picked?.id === d.id;
                return (
                  <Pressable
                    key={d.id}
                    onPress={() => {
                      haptic.tap();
                      setPicked(on ? null : { id: d.id, question: d.question });
                    }}
                    style={[styles.result, on && styles.resultOn]}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.resultText}>{d.question}</Text>
                      <Text style={styles.resultSub}>
                        {t("debate.compose.steps.args", {
                          count: d.argumentCount,
                        })}
                        {" · "}
                        {t("debate.compose.steps.usedIn", { count: d.usedIn })}
                      </Text>
                    </View>
                    {on ? (
                      <View style={styles.check}>
                        <DebateSymbol
                          name={SYMBOL.check}
                          size={12}
                          color="#000"
                          weight="bold"
                        />
                      </View>
                    ) : null}
                  </Pressable>
                );
              })
            ) : results.isFetched ? (
              <Text style={styles.hint}>{t("debate.compose.steps.none")}</Text>
            ) : null}
          </View>
          {picked ? (
            <Animated.View entering={fadeIn}>
              <Text style={styles.hint}>
                {t("debate.compose.steps.willRead", { n })}{" "}
                <Text style={{ color: D.text }}>“{picked.question}”</Text>
              </Text>
              <Text style={styles.label}>{t("debate.compose.steps.why")}</Text>
              <TextInput
                value={reason}
                onChangeText={setReason}
                placeholder={t("debate.compose.steps.whyPlaceholder")}
                placeholderTextColor={D.faint}
                multiline
                maxLength={MAX_POST_CHARS}
                selectionColor={D.accent}
                style={styles.field}
                accessibilityLabel={t("debate.compose.steps.why")}
              />
            </Animated.View>
          ) : null}
        </View>
      )}

      <View style={styles.actions}>
        <Pill
          label={t("debate.compose.steps.addN", { n })}
          tone="primary"
          disabled={!ready}
          onPress={() =>
            onAdd(
              mode === "text"
                ? { type: "text", text: text.trim() }
                : {
                    type: "debate",
                    debateId: picked?.id ?? "",
                    question: picked?.question ?? "",
                    reason: reason.trim(),
                  },
            )
          }
        />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 10,
    padding: 12,
    borderRadius: 14,
    backgroundColor: D.card,
    gap: 10,
  },
  top: { flexDirection: "row", alignItems: "center", gap: 8 },
  close: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: D.button,
    alignItems: "center",
    justifyContent: "center",
  },
  segment: {
    flex: 1,
    flexDirection: "row",
    padding: 3,
    borderRadius: 10,
    backgroundColor: D.sheet,
  },
  segmentItem: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: "center",
  },
  segmentOn: { backgroundColor: "#48484A" },
  segmentText: { color: D.muted, fontSize: 14, fontWeight: "500" },
  segmentTextOn: { color: D.text, fontWeight: "600" },
  field: {
    minHeight: 64,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#48484A",
    padding: 12,
    color: D.text,
    fontSize: 15,
    lineHeight: 21,
    textAlignVertical: "top",
  },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: 18,
    backgroundColor: D.button,
  },
  searchInput: { flex: 1, minHeight: 36, color: D.text, fontSize: 15 },
  results: { marginTop: 8, borderRadius: 12, overflow: "hidden" },
  result: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    backgroundColor: D.sheet,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.hair,
  },
  resultOn: { backgroundColor: D.button },
  resultText: { color: D.text, fontSize: 15, lineHeight: 20 },
  resultSub: { color: D.muted, fontSize: 13, marginTop: 2 },
  check: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: D.text,
    alignItems: "center",
    justifyContent: "center",
  },
  hint: { color: D.muted, fontSize: 13, lineHeight: 18, marginTop: 8 },
  label: {
    color: D.text,
    fontSize: 15,
    fontWeight: "600",
    marginTop: 12,
    marginBottom: 6,
  },
  actions: { flexDirection: "row", justifyContent: "flex-end", gap: 8 },
});
