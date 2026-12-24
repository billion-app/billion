import { useCallback } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestPalette as P, sf } from "~/styles";
import { trpc } from "~/utils/api";
import { D, DebateSymbol, SYMBOL } from "../debate/kit";
import { TopicRow } from "./TopicRow";

export function DebatesHomeRow() {
  const { t } = useAppTranslation();
  const router = useRouter();
  const { data, refetch } = useQuery(trpc.debate.topics.queryOptions());

  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );

  const lead = data?.[0];
  if (!lead) return null;

  return (
    <View style={s.section}>
      <Text
        style={s.title}
        accessibilityRole="header"
        maxFontSizeMultiplier={1.35}
      >
        {t("debatesRow.title")}
      </Text>
      <TopicRow topic={lead} compact />
      <Pressable
        onPress={() => router.navigate("/debates")}
        style={({ pressed }) => [s.all, pressed && s.pressed]}
        accessibilityRole="button"
        testID="home-all-debates"
      >
        <Text style={s.allText} maxFontSizeMultiplier={1.5}>
          {t("debatesRow.all")}
        </Text>
        <DebateSymbol
          name={SYMBOL.chevron}
          size={13}
          weight="semibold"
          color={D.accent}
        />
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  section: { paddingHorizontal: 20 },
  title: {
    ...sf.heavy,
    marginTop: 26,
    fontSize: 26,
    letterSpacing: -0.6,
    color: P.inkOnNight,
  },
  all: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    minHeight: 44,
  },
  pressed: { opacity: 0.6 },
  allText: { color: D.accent, fontSize: 15, fontWeight: "600" },
});
