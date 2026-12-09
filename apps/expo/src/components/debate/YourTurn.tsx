/**
 * What waits on you: unanswered challenges to your claims, and claims someone
 * asked you to prove. These are what a debate really asks you to come back for.
 * A challenge opens where its reply field is, a request where proof is added.
 * Nothing shows when nothing waits.
 */
import type { Href } from "expo-router";
import { useCallback } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useQuery } from "@tanstack/react-query";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { useDebateOpen } from "~/hooks/useDebate";
import { sf } from "~/styles";
import { trpc } from "~/utils/api";
import { authClient } from "~/utils/auth";
import { D, Face, Glyph } from "./parts";

export function YourTurn({
  limit,
  inset = D.page,
}: {
  /** How many to list; the rest are on "Your thinking". */
  limit?: number;
  inset?: number;
}) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const open = useDebateOpen();
  const userId = authClient.useSession().data?.user.id;
  const query = useQuery({
    ...trpc.debate.yourTurn.queryOptions(),
    enabled: open && !!userId,
  });
  const { refetch } = query;
  // Others write while the reader is elsewhere, so look again on return.
  useFocusEffect(
    useCallback(() => {
      if (open && userId) void refetch();
    }, [open, userId, refetch]),
  );
  const turns = userId ? (query.data ?? []).slice(0, limit) : [];
  if (!turns.length) return null;

  return (
    <View style={{ paddingHorizontal: inset }}>
      <Text style={s.heading} accessibilityRole="header">
        {t("debate.turn.title")}
      </Text>
      {turns.map((turn) => {
        const asked = turn.kind === "proof";
        const headline = asked
          ? t("debate.turn.proof")
          : t("debate.turn.challenged", {
              name: turn.byBillion ? t("debate.billion") : (turn.author ?? ""),
            });
        const action = t(asked ? "debate.reply.addProof" : "debate.reply");
        // The reader's own words, then what was said back: the order it happened.
        const said = t("debate.turn.yours", { body: turn.yours });
        return (
          <Pressable
            key={turn.kind + turn.claimId + turn.billId}
            style={({ pressed }) => [s.row, pressed && { opacity: 0.6 }]}
            onPress={() =>
              router.push({
                pathname: "/debate",
                params: { billId: turn.billId, claim: turn.claimId },
              } as unknown as Href)
            }
            accessibilityRole="button"
            accessibilityLabel={[
              headline,
              said,
              asked ? null : turn.body,
              turn.billTitle,
              action,
            ]
              .filter(Boolean)
              .join(". ")}
            testID={`debate-turn-${turn.claimId}`}
          >
            {asked ? (
              // Nobody's face: a request never says who made it.
              <View style={s.proof}>
                <SymbolView
                  name="doc.text.magnifyingglass"
                  size={20}
                  tintColor={D.text}
                  resizeMode="scaleAspectFit"
                  fallback={<Glyph name="quote" size={18} />}
                />
              </View>
            ) : (
              <Face
                name={turn.author}
                mascot={turn.mascot}
                billion={turn.byBillion}
                size={36}
              />
            )}
            <View style={s.words}>
              <Text style={s.name} numberOfLines={1}>
                {headline}
              </Text>
              {/* Barred, so the reader's words never pass for the reply. */}
              <View style={s.mine}>
                <Text style={s.yours} numberOfLines={2}>
                  {said}
                </Text>
              </View>
              {asked ? null : (
                <Text style={s.body} numberOfLines={2}>
                  {turn.body}
                </Text>
              )}
              {/* Says what tapping will do. The whole row is the button. */}
              <View style={s.action}>
                <Text style={s.actionText}>{action}</Text>
              </View>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  heading: {
    ...sf.semibold,
    fontSize: 15,
    color: D.no,
    paddingTop: 8,
    paddingBottom: 4,
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.line,
  },
  // The size and corners of a face, so the rows line up.
  proof: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: D.field,
  },
  words: { flex: 1, gap: 8 },
  mine: { paddingLeft: 10, borderLeftWidth: 2, borderLeftColor: D.thread },
  action: {
    alignSelf: "flex-start",
    justifyContent: "center",
    minHeight: 32,
    paddingHorizontal: 16,
    marginTop: 2,
    borderRadius: 16,
    backgroundColor: D.text,
  },
  actionText: { ...sf.semibold, fontSize: 13, color: "#000000" },
  name: { ...sf.semibold, fontSize: 15, lineHeight: 20, color: D.name },
  body: { ...sf.medium, fontSize: 15, lineHeight: 20, color: D.text },
  yours: { ...sf.medium, fontSize: 15, lineHeight: 20, color: D.soft },
});
