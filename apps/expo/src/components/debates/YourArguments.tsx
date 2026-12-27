/** The sidebar's list of arguments the reader has read or answered. */
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQueries } from "@tanstack/react-query";

import type { RouterOutputs } from "~/utils/api";
import type { MyArgument, Touch } from "~/utils/my-arguments";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { useMyArguments } from "~/hooks/useMyArguments";
import { trpc } from "~/utils/api";
import { D, haptic } from "../debate/kit";
import { Avatar, useAuthorName } from "../debate/ui";

const SHOWN = 4;

const DID = {
  opened: "debatesTab.did.opened",
  agreed: "debatesTab.did.agreed",
  disagreed: "debatesTab.did.disagreed",
  replied: "debatesTab.did.replied",
  posted: "debatesTab.did.posted",
  flipped: "debatesTab.did.flipped",
} as const satisfies Record<Touch, string>;

export function YourArguments({
  open,
  onLeave,
}: {
  open: boolean;
  onLeave: () => void;
}) {
  const { t } = useAppTranslation();
  // A few spares, in case some have been removed since.
  const recent = useMyArguments().slice(0, SHOWN * 2);
  const threads = useQueries({
    queries: recent.map(({ postId }) => ({
      ...trpc.debate.thread.queryOptions({ postId }),
      enabled: open,
      retry: false,
    })),
  });
  const rows = recent
    .flatMap((entry, i) => {
      const thread = threads[i]?.data;
      return thread && !thread.post.removed ? [{ entry, thread }] : [];
    })
    .slice(0, SHOWN);
  if (!rows.length) return null;
  return (
    <View>
      <Text style={s.section} accessibilityRole="header">
        {t("debatesTab.yourArguments")}
      </Text>
      {rows.map(({ entry, thread }) => (
        <Row
          key={entry.postId}
          entry={entry}
          thread={thread}
          onLeave={onLeave}
        />
      ))}
    </View>
  );
}

function Row({
  entry,
  thread,
  onLeave,
}: {
  entry: MyArgument;
  thread: RouterOutputs["debate"]["thread"];
  onLeave: () => void;
}) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const authorName = useAuthorName();
  const { post, debate } = thread;
  const name = authorName(post.author);
  const where = debate.measure
    ? t("debatesTab.prop", { number: String(debate.measure.number) })
    : debate.bill?.number;
  const did = t(DID[entry.how]);
  return (
    <Pressable
      onPress={() => {
        haptic.tap();
        onLeave();
        router.push({
          pathname: "/debate/post/[postId]",
          params: { postId: post.id },
        });
      }}
      style={({ pressed }) => [s.row, pressed && s.pressed]}
      accessibilityRole="button"
      accessibilityLabel={[did, name, post.body, where]
        .filter(Boolean)
        .join(". ")}
    >
      <Avatar author={post.author} size={36} />
      <View style={s.words}>
        <Text style={s.name} numberOfLines={1}>
          {name}
        </Text>
        <Text style={s.body} numberOfLines={2}>
          {post.body}
        </Text>
        <Text style={s.did}>{where ? `${did} · ${where}` : did}</Text>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  section: {
    color: D.muted,
    fontSize: 15,
    fontWeight: "500",
    marginTop: 28,
    marginBottom: 4,
  },
  row: { flexDirection: "row", gap: 12, paddingVertical: 10 },
  pressed: { opacity: 0.6 },
  words: { flex: 1, gap: 2 },
  name: { color: D.name, fontSize: 15, fontWeight: "600" },
  body: { color: D.text, fontSize: 15, lineHeight: 20 },
  did: { color: D.muted, fontSize: 13, marginTop: 2 },
});
