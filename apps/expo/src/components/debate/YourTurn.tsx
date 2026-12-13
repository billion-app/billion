/**
 * What waits on you, oldest first: challenges and conditions on your claims,
 * and requests to prove one. Each row shows the words of yours it answers and
 * the same buttons the thread shows, which open the debate with that action.
 * Turns on one bill sit under that bill's name, said once. Nothing shows when
 * nothing waits.
 */
import type { Href } from "expo-router";
import { useCallback } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import type { DebateTurnButton } from "@acme/validators/debate";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { useDebateOpen } from "~/hooks/useDebate";
import { sf } from "~/styles";
import { trpc } from "~/utils/api";
import { authClient } from "~/utils/auth";
import { ageOf } from "~/utils/debate-map";
import { D, Face } from "./parts";
import { KindLabel, TurnButtons } from "./Turns";

/** The action a turn's button opens the debate with. */
export const TURN_ACTS = {
  add_proof: "proof",
  challenge: "challenge",
  concede: "concede",
} as const satisfies Record<DebateTurnButton, string>;
export type TurnAct = (typeof TURN_ACTS)[DebateTurnButton];

const KINDS = {
  proof: "proof",
  challenge: "challenged",
  condition: "condition",
} as const;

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
  // Bills keep the order of their oldest turn; a Map remembers insertion.
  const bills = new Map<string, typeof turns>();
  for (const turn of turns)
    bills.set(turn.billId, [...(bills.get(turn.billId) ?? []), turn]);

  const row = (turn: (typeof turns)[number]) => {
    const name = turn.byBillion ? t("debate.billion") : (turn.author ?? "");
    const age = ageOf(turn.at);
    // The reader's own words, then what was said back: the order it happened.
    const said = t("debate.turn.yours", { body: turn.quote ?? turn.yours });
    const go = (act?: TurnAct) =>
      router.push({
        pathname: "/debate",
        params: {
          billId: turn.billId,
          claim: turn.claimId,
          ...(act ? { act } : {}),
          ...(turn.replyId ? { reply: turn.replyId } : {}),
        },
      } as unknown as Href);
    return (
      <View
        key={turn.kind + turn.claimId + (turn.replyId ?? name)}
        style={s.row}
        testID={`debate-turn-${turn.replyId ?? turn.claimId}`}
      >
        <Face
          name={turn.author}
          mascot={turn.mascot}
          billion={turn.byBillion}
          size={36}
        />
        <View style={s.words}>
          <Pressable
            onPress={() => go()}
            accessibilityRole="button"
            accessibilityLabel={[
              name,
              t(`debate.did.${KINDS[turn.kind]}`),
              turn.billTitle,
              said,
              turn.body,
            ]
              .filter(Boolean)
              .join(". ")}
            style={({ pressed }) => [s.read, pressed && { opacity: 0.6 }]}
          >
            <View style={s.head}>
              <Text style={s.name}>{name}</Text>
              <KindLabel kind={KINDS[turn.kind]} />
              <View style={{ flex: 1 }} />
              <Text style={s.age}>
                {age.unit === "now"
                  ? t("debate.now")
                  : t(`debate.${age.unit}`, { count: age.count })}
              </Text>
            </View>
            {/* Barred, so the reader's words never pass for the reply. */}
            <View style={s.mine}>
              <Text style={s.yours} numberOfLines={3}>
                {said}
              </Text>
            </View>
            {turn.body ? (
              <Text style={s.body} numberOfLines={4}>
                {turn.body}
              </Text>
            ) : null}
          </Pressable>
          <TurnButtons
            kind={turn.kind}
            noun={turn.noun}
            onPress={(button) => go(TURN_ACTS[button])}
          />
        </View>
      </View>
    );
  };

  return (
    <View style={{ paddingHorizontal: inset }}>
      <Text style={s.heading} accessibilityRole="header">
        {t("debate.turn.title")}
      </Text>
      {[...bills.values()].flatMap((onBill) => [
        <Text
          key={onBill[0]?.billId}
          style={s.bill}
          numberOfLines={2}
          accessibilityRole="header"
        >
          {onBill[0]?.billTitle}
        </Text>,
        ...onBill.map((turn) => row(turn)),
      ])}
    </View>
  );
}

const s = StyleSheet.create({
  heading: {
    ...sf.semibold,
    fontSize: 15,
    color: D.due,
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
  words: { flex: 1 },
  read: { gap: 6 },
  head: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 20 },
  age: { ...sf.medium, fontSize: 15, color: D.soft },
  bill: {
    ...sf.medium,
    fontSize: 13,
    lineHeight: 18,
    color: D.soft,
    paddingTop: 12,
  },
  mine: { paddingLeft: 10, borderLeftWidth: 2, borderLeftColor: D.thread },
  name: { ...sf.semibold, fontSize: 15, lineHeight: 20, color: D.name },
  body: { ...sf.medium, fontSize: 15, lineHeight: 20, color: D.text },
  yours: { ...sf.medium, fontSize: 15, lineHeight: 20, color: D.soft },
});
