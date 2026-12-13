/**
 * Picking the words to quote straight from the bill, so nobody has to type
 * them out: find a sentence and tap it.
 */
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { useDebounced } from "~/hooks/useDebounce";
import { sf } from "~/styles";
import { trpc } from "~/utils/api";
import { D, Field, Glyph } from "./parts";

export function BillPassages({
  billId,
  picked,
  onPick,
}: {
  billId: string;
  picked: string;
  onPick: (passage: string) => void;
}) {
  const { t } = useAppTranslation();
  const [search, setSearch] = useState("");
  const query = useDebounced(search.trim(), 300);
  const passages = useQuery(
    trpc.debate.passages.queryOptions({ billId, query }),
  );
  // Once one is picked, the others step out of the way.
  const shown = passages.data?.includes(picked)
    ? [picked]
    : (passages.data ?? []).slice(0, 5);

  return (
    <View style={s.list}>
      <Field
        value={search}
        onChangeText={setSearch}
        maxLength={60}
        placeholder={t("debate.findInBill")}
        accessibilityLabel={t("debate.findInBill")}
        style={s.search}
      />
      {shown.map((passage) => {
        const on = passage === picked;
        return (
          <Pressable
            key={passage}
            style={({ pressed }) => [s.passage, pressed && { opacity: 0.6 }]}
            onPress={() => onPick(on ? "" : passage)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
          >
            <Text style={[s.words, on && s.on]} numberOfLines={on ? 8 : 3}>
              {passage}
            </Text>
            {on ? <Glyph name="checked" size={16} color={D.text} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  list: { gap: 4 },
  search: {
    ...sf.medium,
    fontSize: 15,
    color: D.text,
    backgroundColor: D.field,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    minHeight: 44,
  },
  passage: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.line,
  },
  words: {
    ...sf.medium,
    flex: 1,
    fontSize: 15,
    lineHeight: 21,
    color: D.soft,
  },
  on: { color: D.text },
});
