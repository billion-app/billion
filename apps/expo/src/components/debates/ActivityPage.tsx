/** Who is waiting on the reader, laid out like Threads' Activity. */
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import type { Me } from "./kit";
import type { RouterOutputs } from "~/utils/api";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { trpc } from "~/utils/api";
import { showCaughtUp } from "~/utils/debates-caught-up";
import { D } from "../debate/kit";
import { VERB_PAST } from "../debate/Post";
import {
  AgeText,
  Avatar,
  EmptyState,
  ErrorState,
  useAuthorName,
} from "../debate/ui";
import { Button } from "./kit";

type Item = RouterOutputs["debate"]["inbox"]["owed"][number];

export function ActivityPage({
  me,
  onSignIn,
}: {
  me: Me | null;
  onSignIn: () => void;
}) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const [chip, setChip] = useState<"all" | "yours">("all");
  const inbox = useQuery({
    ...trpc.debate.inbox.queryOptions(),
    enabled: !!me,
  });
  const owed = inbox.data?.owed ?? [];
  const notes = inbox.data?.crosses.length ?? 0;
  const caughtUp = me ? showCaughtUp(owed.length, me.lastActiveAt) : false;

  return (
    <View>
      <Text style={s.title} accessibilityRole="header">
        {t("debatesTab.activity")}
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={s.chips}
      >
        {(["all", "yours"] as const).map((key) => (
          <Pressable
            key={key}
            onPress={() => setChip(key)}
            style={[s.chip, chip === key && s.chipOn]}
            accessibilityRole="tab"
            accessibilityState={{ selected: chip === key }}
            testID={`debates-chip-${key}`}
          >
            <Text style={s.chipText} maxFontSizeMultiplier={1.4}>
              {key === "all" ? t("debatesTab.all") : t("debate.inbox.title")}
              {key === "yours" && owed.length ? ` ${owed.length}` : ""}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {!me ? (
        <View style={s.signedOut}>
          <Text style={s.grey}>{t("debatesTab.activityWhy")}</Text>
          <Button label={t("debatesTab.signIn")} onPress={onSignIn} solid />
        </View>
      ) : inbox.isError ? (
        <ErrorState
          under
          error={inbox.error}
          onRetry={() => void inbox.refetch()}
        />
      ) : !inbox.data ? null : (
        <>
          {owed.map((item) => (
            <Row key={item.request.id} item={item} />
          ))}
          {chip === "all" && notes ? (
            <Pressable
              onPress={() => router.push("/debate/inbox")}
              style={({ pressed }) => [s.notes, pressed && s.pressed]}
              accessibilityRole="button"
            >
              <Text style={s.name}>{t("debatesTab.privateNotes")}</Text>
              <Text style={s.grey}>{notes}</Text>
            </Pressable>
          ) : null}
          {!owed.length && !(chip === "all" && notes) ? (
            <EmptyState
              under
              title={t(caughtUp ? "debatesTab.caughtUp" : "debatesTab.nothing")}
              body={t("debatesTab.caughtUpBody")}
            />
          ) : null}
        </>
      )}
    </View>
  );
}

function Row({ item }: { item: Item }) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const name = useAuthorName()(item.request.author);
  const { request, yourPost } = item;
  const open = () =>
    router.push({
      pathname: "/debate/post/[postId]",
      params: { postId: yourPost.id },
    });
  return (
    <Pressable
      onPress={open}
      style={({ pressed }) => [s.row, pressed && s.pressed]}
      accessibilityRole="button"
      testID="debates-waiting"
    >
      <Avatar author={request.author} />
      <View style={s.main}>
        <View style={s.head}>
          <View style={s.who}>
            <Text style={s.name} numberOfLines={1}>
              {name} <AgeText when={request.createdAt} />
            </Text>
            <Text style={s.grey} numberOfLines={1}>
              {t(VERB_PAST[request.kind])}
              {yourPost.measureLabel ? ` · ${yourPost.measureLabel}` : ""}
            </Text>
          </View>
          <Button label={t("debatesTab.answer")} onPress={open} solid />
        </View>
        <Text style={s.body} numberOfLines={3}>
          {request.body}
        </Text>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  title: {
    color: D.text,
    fontSize: 32,
    fontWeight: "800",
    letterSpacing: -0.8,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  chips: { gap: 8, paddingHorizontal: 16, paddingVertical: 12 },
  chip: {
    minHeight: 36,
    minWidth: 72,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: D.hair,
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  chipOn: { backgroundColor: D.card },
  chipText: { color: D.text, fontSize: 15, fontWeight: "600" },
  signedOut: { padding: 16, gap: 14, alignItems: "flex-start" },
  row: { flexDirection: "row", gap: 12, paddingLeft: 16, paddingTop: 12 },
  main: {
    flex: 1,
    minWidth: 0,
    gap: 6,
    paddingRight: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.hair,
  },
  head: { flexDirection: "row", alignItems: "center", gap: 10 },
  who: { flex: 1, minWidth: 0 },
  name: { color: D.name, fontSize: 15, fontWeight: "600", lineHeight: 21 },
  grey: { color: D.muted, fontSize: 15, fontWeight: "400", lineHeight: 21 },
  body: { color: D.text, fontSize: 15, lineHeight: 21 },
  notes: {
    flexDirection: "row",
    justifyContent: "space-between",
    padding: 16,
  },
  pressed: { opacity: 0.6 },
});
