/**
 * "Changed my mind": the reader picks which parts of a post did it, and anyone
 * can read who was persuaded and by what. There is no count without reasons.
 */
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useMutation } from "@tanstack/react-query";

import { DEBATE_NOTE_MAX, mindChangeParts } from "@acme/validators/debate";

import type { DebateClaim, DebateMap } from "~/hooks/useDebate";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { debateErrorKey, refreshDebate } from "~/hooks/useDebate";
import { sf } from "~/styles";
import { trpc } from "~/utils/api";
import { claimName } from "./ClaimPost";
import { BottomSheet, D, Face, Field, Glyph, Sheet, TextButton } from "./parts";

export function MindSheet({
  map,
  claim,
  onClose,
}: {
  map: DebateMap;
  claim: DebateClaim;
  onClose: () => void;
}) {
  const { t } = useAppTranslation();
  const parts = mindChangeParts(claim);
  const name = claimName(claim, t);
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [note, setNote] = useState("");
  const save = useMutation(
    trpc.debate.changeMind.mutationOptions({
      onSuccess: () => {
        void refreshDebate();
        onClose();
      },
    }),
  );
  const length = Array.from(note.trim()).length;

  return (
    <Sheet
      title={t("debate.mind.title")}
      onClose={onClose}
      action={
        <TextButton
          label={t("debate.post")}
          disabled={!picked.size || length > DEBATE_NOTE_MAX || save.isPending}
          onPress={() =>
            save.mutate({
              claimId: claim.id,
              billId: map.bill.id,
              parts: parts.filter((part) => picked.has(part)),
              note,
            })
          }
          testID="debate-mind-post"
        />
      }
    >
      <View style={s.page}>
        <Text style={s.means}>
          {t("debate.mind.means", { name })}{" "}
          {t("debate.concede.credit", { name })}
        </Text>
        <Text style={s.label}>{t("debate.mind.whose", { name })}</Text>
        {parts.map((part, index) => {
          const on = picked.has(part);
          const quoted = !!claim.quote && index === parts.length - 1;
          return (
            <Pressable
              key={part}
              style={({ pressed }) => [s.part, pressed && { opacity: 0.6 }]}
              onPress={() => {
                const next = new Set(picked);
                if (!next.delete(part)) next.add(part);
                setPicked(next);
              }}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              testID={`debate-mind-part-${index}`}
            >
              <Glyph
                name={on ? "boxOn" : "box"}
                size={22}
                color={on ? D.text : D.soft}
              />
              {quoted ? (
                <View style={{ flex: 1, gap: 2 }}>
                  {/* Says whose words these are: the post's, or its source's. */}
                  <Text style={s.label}>
                    {t(
                      claim.quoteChecked
                        ? "debate.mind.quotedBill"
                        : "debate.mind.quotedSource",
                      { name },
                    )}
                  </Text>
                  <Text style={s.partText}>“{part}”</Text>
                </View>
              ) : (
                <Text style={[s.partText, { flex: 1 }]}>{part}</Text>
              )}
            </Pressable>
          );
        })}
        <Field
          multiline
          value={note}
          onChangeText={setNote}
          placeholder={t("debate.mind.note")}
          accessibilityLabel={t("debate.mind.note")}
          style={s.note}
          testID="debate-mind-note"
        />
        {length > DEBATE_NOTE_MAX - 80 ? (
          <Text
            style={[s.count, length > DEBATE_NOTE_MAX && { color: D.error }]}
          >
            {DEBATE_NOTE_MAX - length}
          </Text>
        ) : null}
        <Text style={s.final}>{t("debate.mind.final")}</Text>
        {save.error ? (
          <Text style={s.error} accessibilityRole="alert">
            {t(debateErrorKey(save.error))}
          </Text>
        ) : null}
      </View>
    </Sheet>
  );
}

/** Who a post persuaded, with the parts and the note each gave. */
export function MindListSheet({
  claim,
  onClose,
}: {
  claim: DebateClaim;
  onClose: () => void;
}) {
  const { t } = useAppTranslation();
  return (
    // A short list, so a short sheet with the post still in view behind it.
    <BottomSheet onClose={onClose} dismissTestID="debate-minds-dismiss">
      <Text style={s.title} accessibilityRole="header">
        {t("debate.mind.count", { count: claim.changedMinds.length })}
      </Text>
      <ScrollView style={s.list}>
        {claim.changedMinds.map((change, index) => (
          <View key={index} style={s.row}>
            <Face name={change.name} mascot={change.mascot} size={36} />
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={s.name}>
                {change.mine ? t("debate.you") : (change.name ?? "")}
              </Text>
              {change.conceded ? (
                // Conceding names the whole reply, so there are no parts.
                <Text style={s.becauseText}>{t("debate.mind.conceded")}</Text>
              ) : (
                change.parts.map((part) => (
                  <View key={part} style={s.because}>
                    <Text style={s.becauseText}>“{part}”</Text>
                  </View>
                ))
              )}
              {change.note ? <Text style={s.words}>{change.note}</Text> : null}
            </View>
          </View>
        ))}
      </ScrollView>
    </BottomSheet>
  );
}

const s = StyleSheet.create({
  page: { paddingHorizontal: D.page, paddingTop: 16 },
  label: { ...sf.medium, fontSize: 13, color: D.soft, paddingBottom: 4 },
  means: {
    ...sf.medium,
    fontSize: 13,
    lineHeight: 18,
    color: D.soft,
    paddingBottom: 12,
  },
  part: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.line,
  },
  partText: {
    ...sf.medium,
    fontSize: 15,
    lineHeight: 21,
    color: D.text,
  },
  note: {
    ...sf.medium,
    fontSize: 15,
    lineHeight: 21,
    color: D.text,
    minHeight: 72,
    marginTop: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: D.edge,
    backgroundColor: D.field,
    textAlignVertical: "top",
  },
  count: { ...sf.medium, fontSize: 13, color: D.soft, textAlign: "right" },
  final: { ...sf.medium, fontSize: 13, color: D.soft, paddingTop: 16 },
  error: { ...sf.semibold, fontSize: 15, color: D.error, paddingTop: 16 },
  title: { ...sf.semibold, fontSize: 18, color: D.text, paddingBottom: 4 },
  list: { maxHeight: 420 },
  row: {
    flexDirection: "row",
    gap: 12,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: D.line,
  },
  name: { ...sf.semibold, fontSize: 15, lineHeight: 20, color: D.name },
  because: { paddingLeft: 10, borderLeftWidth: 2, borderLeftColor: D.thread },
  becauseText: { ...sf.medium, fontSize: 15, lineHeight: 21, color: D.soft },
  words: { ...sf.medium, fontSize: 15, lineHeight: 21, color: D.text },
});
