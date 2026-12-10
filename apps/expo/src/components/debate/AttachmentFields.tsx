/** The composer's fields for a chart or a poll. */
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { sf } from "~/styles";
import { D, Field, Glyph } from "./parts";

export interface Extra {
  kind: "chart" | "poll" | null;
  title: string;
  unit: string;
  source: string;
  rows: { label: string; value: string }[];
  options: string[];
}

export const EMPTY_EXTRA: Extra = {
  kind: null,
  title: "",
  unit: "",
  source: "",
  rows: [
    { label: "", value: "" },
    { label: "", value: "" },
  ],
  options: ["", ""],
};

/** What would be sent. Empty lines are dropped; the schema judges the rest. */
export function toAttachment(extra: Extra) {
  if (extra.kind === "poll")
    return {
      type: "poll" as const,
      options: extra.options.filter((option) => option.trim()),
    };
  if (extra.kind !== "chart") return null;
  const source = extra.source.trim();
  return {
    type: "chart" as const,
    title: extra.title,
    unit: extra.unit.trim() || undefined,
    // An unfinished link fails here, before the writer presses Post.
    source: /^https:\/\/[^\s/]+\.[^\s]+$/.test(source) ? source : undefined,
    rows: extra.rows
      .filter((row) => row.label.trim() || row.value.trim())
      .map((row) => ({
        label: row.label,
        value: row.value.trim()
          ? Number(row.value.replace(/,/g, ""))
          : undefined,
      })),
  };
}

export function AttachmentFields({
  value,
  onChange,
}: {
  value: Extra;
  onChange: (value: Extra) => void;
}) {
  const { t } = useAppTranslation();
  if (!value.kind) return null;
  const set = (change: Partial<Extra>) => onChange({ ...value, ...change });
  const input = (
    text: string,
    placeholder: string,
    onText: (text: string) => void,
    props: Partial<React.ComponentProps<typeof Field>> = {},
  ) => (
    <Field
      value={text}
      onChangeText={onText}
      placeholder={placeholder}
      accessibilityLabel={placeholder}
      {...props}
      style={[s.field, props.style]}
    />
  );
  const more = (label: string, onPress: () => void) => (
    <Pressable style={s.more} onPress={onPress} accessibilityRole="button">
      <Glyph name="plus" size={16} color={D.soft} />
      <Text style={s.note}>{label}</Text>
    </Pressable>
  );

  if (value.kind === "poll")
    return (
      <View style={s.block}>
        {value.options.map((option, index) => (
          // The list only grows, so a line's place is its identity.
          <View key={index}>
            {input(
              option,
              t("debate.poll.option", { number: index + 1 }),
              (text) =>
                set({
                  options: value.options.map((old, at) =>
                    at === index ? text : old,
                  ),
                }),
              { maxLength: 40, testID: `debate-option-${index}` },
            )}
          </View>
        ))}
        {value.options.length < 4
          ? more(t("debate.poll.addOption"), () =>
              set({ options: [...value.options, ""] }),
            )
          : null}
        <Text style={s.note}>{t("debate.poll.note")}</Text>
      </View>
    );

  const row = (index: number, change: { label?: string; value?: string }) =>
    set({
      rows: value.rows.map((old, at) =>
        at === index ? { ...old, ...change } : old,
      ),
    });
  return (
    <View style={s.block}>
      {input(value.title, t("debate.chart.title"), (title) => set({ title }), {
        maxLength: 60,
      })}
      {value.rows.map((line, index) => (
        <View key={index} style={s.pair}>
          {input(
            line.label,
            t("debate.chart.label"),
            (label) => row(index, { label }),
            { maxLength: 24, style: { flex: 2 } },
          )}
          {input(
            line.value,
            t("debate.chart.value"),
            (number) => row(index, { value: number }),
            { keyboardType: "decimal-pad", style: { flex: 1 } },
          )}
        </View>
      ))}
      {input(value.unit, t("debate.chart.unit"), (unit) => set({ unit }), {
        maxLength: 8,
      })}
      {input(
        value.source,
        t("debate.chart.source"),
        (source) => set({ source }),
        { autoCapitalize: "none", autoCorrect: false, keyboardType: "url" },
      )}
    </View>
  );
}

const s = StyleSheet.create({
  block: { paddingTop: 16, gap: 8 },
  pair: { flexDirection: "row", gap: 8 },
  field: {
    ...sf.medium,
    fontSize: 15,
    color: D.text,
    borderWidth: 1,
    borderColor: D.line,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    minHeight: 44,
  },
  more: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 34 },
  note: { ...sf.medium, fontSize: 13, color: D.soft },
});
