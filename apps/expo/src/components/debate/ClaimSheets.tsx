/** A writer's record, and conceding a claim openly. */
import { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { SymbolView } from "expo-symbols";

import type {
  DebateClaim,
  DebateMap,
  useDebateActions,
} from "~/hooks/useDebate";
import type { AppTranslate } from "~/i18n/app-strings";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { sf } from "~/styles";
import { claimName } from "./ClaimPost";
import { mascotColor } from "./Mascot";
import { D, Face, Sheet, SolidButton } from "./parts";

type Record_ = NonNullable<DebateClaim["author"]>["record"];

/** Each fact with an Apple symbol and a colour of its own. */
export function recordFacts(record: Record_, t: AppTranslate) {
  return [
    {
      symbol: "bubble.left.and.bubble.right.fill",
      color: "#F49AC1",
      label: t("debate.record.answered"),
      value: record.challenged
        ? t("debate.record.of", {
            answered: record.answered,
            total: record.challenged,
          })
        : t("debate.record.none"),
    },
    {
      symbol: "checkmark.seal.fill",
      color: "#8FCB6B",
      label: t("debate.record.quotes"),
      value: String(record.checkedQuotes),
    },
    {
      symbol: "arrow.triangle.2.circlepath",
      color: "#F2B23A",
      label: t("debate.record.minds"),
      value: String(record.changedMinds),
    },
    {
      symbol: "flag.fill",
      color: "#FF8F6B",
      label: t("debate.record.gaveUp"),
      value: String(record.gaveUp),
    },
    {
      symbol: "equal.circle.fill",
      color: "#E9D9B4",
      label: t("debate.record.consistency"),
      value:
        record.positions < 5
          ? t("debate.record.tooFew")
          : record.openClashes
            ? t("debate.record.clashes", { count: record.openClashes })
            : t("debate.record.consistent"),
    },
  ] as const;
}

export function RecordRows({ record }: { record: Record_ }) {
  const { t } = useAppTranslation();
  return (
    <View style={s.facts}>
      {recordFacts(record, t).map((fact) => (
        <View key={fact.label} style={s.fact} accessible>
          <View style={[s.badge, { backgroundColor: `${fact.color}26` }]}>
            <SymbolView
              name={fact.symbol}
              size={20}
              tintColor={fact.color}
              resizeMode="scaleAspectFit"
              // Elsewhere the coloured disc stands alone.
              fallback={
                <View style={[s.dot, { backgroundColor: fact.color }]} />
              }
            />
          </View>
          <Text style={s.factLabel}>{fact.label}</Text>
          <Text style={s.factValue}>{fact.value}</Text>
        </View>
      ))}
    </View>
  );
}

export function RecordSheet({
  claim,
  onClose,
}: {
  claim: DebateClaim;
  onClose: () => void;
}) {
  const { t } = useAppTranslation();
  if (!claim.author) return null;
  return (
    <Sheet
      title={t("debate.record")}
      onClose={onClose}
      closeLabel={t("debate.close")}
      glow={mascotColor(claim.author.name, claim.author.mascot)}
    >
      <View style={s.who}>
        <Face
          name={claim.author.name}
          mascot={claim.author.mascot}
          size={104}
        />
        <Text style={s.whoName}>{claim.author.name}</Text>
      </View>
      <RecordRows record={claim.author.record} />
      <Text style={s.note}>{t("debate.record.note")}</Text>
    </Sheet>
  );
}

/**
 * Conceding a claim. It is final, so the sheet says what closes with it
 * before the reader confirms. Opened from a reply's own button the reply is
 * known; from the menu the reader first says which reply changed their mind.
 */
export function ConcedeSheet({
  map,
  claim,
  becauseId,
  actions,
  onClose,
}: {
  map: DebateMap;
  claim: DebateClaim;
  /** The challenge or condition being conceded to, when the reader chose it. */
  becauseId?: string;
  actions: ReturnType<typeof useDebateActions>;
  onClose: () => void;
}) {
  const { t } = useAppTranslation();
  const [choice, setChoice] = useState<{ id?: string } | null>(
    becauseId ? { id: becauseId } : null,
  );
  const repliers = map.links
    .filter(
      (link) =>
        link.toId === claim.id &&
        (link.relation === "challenges" || link.relation === "condition"),
    )
    .flatMap((link) => {
      const reply = map.claims.find((other) => other.id === link.fromId);
      return reply && !reply.mine && reply.body ? [{ link, reply }] : [];
    });

  if (!choice)
    return (
      <Sheet title={t("debate.giveUp")} onClose={onClose}>
        <View style={s.intro}>
          <Text style={s.question} accessibilityRole="header">
            {t("debate.giveUpTitle")}
          </Text>
          <Text style={s.note2}>{t("debate.giveUpBody")}</Text>
        </View>
        {repliers.map(({ reply }) => (
          <Pressable
            key={reply.id}
            style={({ pressed }) => [s.option, pressed && { opacity: 0.5 }]}
            onPress={() => setChoice({ id: reply.id })}
            accessibilityRole="button"
          >
            <Face
              name={reply.author?.name ?? null}
              mascot={reply.author?.mascot}
              billion={reply.byBillion}
            />
            <View style={{ flex: 1 }}>
              <Text style={s.optionName}>{claimName(reply, t)}</Text>
              <Text style={s.optionBody}>{reply.body}</Text>
            </View>
          </Pressable>
        ))}
        <Pressable
          style={({ pressed }) => [s.option, pressed && { opacity: 0.5 }]}
          onPress={() => setChoice({})}
          accessibilityRole="button"
          testID="debate-give-up-other"
        >
          <Text style={s.optionName}>{t("debate.giveUpOther")}</Text>
        </Pressable>
      </Sheet>
    );

  const because = repliers.find(({ reply }) => reply.id === choice.id);
  const askers = claim.proofAskers;
  return (
    <Sheet title={t("debate.concede.confirm")} onClose={onClose}>
      <View style={s.confirm}>
        <Text style={s.question} accessibilityRole="header">
          {t(`debate.concede.title.${claim.noun}`)}
        </Text>
        {because ? (
          <Text style={s.replied}>
            <Text style={{ color: D.text }}>
              {t(
                because.link.relation === "condition"
                  ? "debate.concede.condition"
                  : "debate.concede.challenged",
                { name: claimName(because.reply, t) },
              )}
            </Text>{" "}
            “{because.reply.body}”
          </Text>
        ) : null}
        <Text style={s.note2}>
          {[
            claim.repliesUnder
              ? t(`debate.concede.body.${claim.noun}`, {
                  count: claim.repliesUnder,
                })
              : t(`debate.concede.alone.${claim.noun}`),
            askers.length === 1
              ? t("debate.concede.proofOne", { name: askers[0] ?? "" })
              : askers.length
                ? t("debate.concede.proofMany", { count: askers.length })
                : null,
            t("debate.concede.final"),
          ]
            .filter(Boolean)
            .join(" ")}
        </Text>
        {/* Keeping the claim is the safe choice, so it is the bold one. */}
        <SolidButton
          label={t("debate.cancel")}
          onPress={onClose}
          testID="debate-concede-cancel"
        />
        <Pressable
          style={({ pressed }) => [s.concede, pressed && { opacity: 0.6 }]}
          onPress={() => {
            actions.concede.mutate({
              claimId: claim.id,
              becauseId: because?.reply.id,
            });
            onClose();
          }}
          accessibilityRole="button"
          testID="debate-concede-confirm"
        >
          <Text style={s.concedeText}>{t("debate.concede.confirm")}</Text>
        </Pressable>
      </View>
    </Sheet>
  );
}

/** Report, block or delete, in the system's own menu. */
export function claimMenu(
  claim: DebateClaim,
  actions: ReturnType<typeof useDebateActions>,
  asSignedIn: (action: () => void) => void,
  t: AppTranslate,
  onGiveUp: () => void,
) {
  const cancel = { text: t("debate.cancel"), style: "cancel" as const };
  if (claim.mine) {
    const confirm = () =>
      Alert.alert(t("debate.delete"), t("debate.deleteBody"), [
        cancel,
        {
          text: t("debate.delete"),
          style: "destructive",
          onPress: () => actions.remove.mutate({ claimId: claim.id }),
        },
      ]);
    Alert.alert(claimName(claim, t), undefined, [
      ...(claim.status === "given_up" || claim.closed
        ? []
        : [{ text: t("debate.giveUp"), onPress: onGiveUp }]),
      {
        text: t("debate.delete"),
        style: "destructive",
        onPress: confirm,
      },
      cancel,
    ]);
    return;
  }
  Alert.alert(claimName(claim, t), undefined, [
    {
      text: t("debate.report"),
      onPress: () =>
        asSignedIn(() =>
          Alert.alert(t("debate.reportWhy"), undefined, [
            ...(["abuse", "spam", "false", "other"] as const).map((reason) => ({
              text: t(`debate.report.${reason}`),
              onPress: () =>
                actions.report.mutate({ claimId: claim.id, reason }),
            })),
            cancel,
          ]),
        ),
    },
    {
      text: t("debate.block"),
      style: "destructive",
      onPress: () =>
        asSignedIn(() => actions.block.mutate({ claimId: claim.id })),
    },
    cancel,
  ]);
}

const s = StyleSheet.create({
  who: { alignItems: "center", gap: 18, paddingTop: 32, paddingBottom: 36 },
  whoName: { ...sf.bold, fontSize: 28, color: D.name },
  facts: { paddingHorizontal: D.page, gap: 8 },
  fact: { flexDirection: "row", alignItems: "center", gap: 16, minHeight: 68 },
  badge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  dot: { width: 12, height: 12, borderRadius: 6 },
  factLabel: {
    ...sf.medium,
    flex: 1,
    fontSize: 17,
    lineHeight: 22,
    color: D.text,
  },
  factValue: { ...sf.semibold, fontSize: 17, color: D.name },
  note: {
    ...sf.medium,
    fontSize: 15,
    lineHeight: 22,
    color: D.soft,
    paddingHorizontal: D.page,
    paddingVertical: 32,
    textAlign: "center",
  },
  intro: { padding: D.page, paddingTop: 24, gap: 8 },
  confirm: { padding: D.page, paddingTop: 24, gap: 16 },
  replied: { ...sf.medium, fontSize: 15, lineHeight: 21, color: D.soft },
  concede: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: D.edge,
    alignItems: "center",
    justifyContent: "center",
  },
  concedeText: { ...sf.semibold, fontSize: 16, color: D.text },
  question: { ...sf.semibold, fontSize: 18, color: D.text },
  note2: { ...sf.medium, fontSize: 15, color: D.soft },
  option: {
    flexDirection: "row",
    gap: 12,
    padding: D.page,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.line,
  },
  optionName: { ...sf.semibold, fontSize: 15, color: D.text },
  optionBody: {
    ...sf.medium,
    fontSize: 15,
    lineHeight: 21,
    color: D.text,
    marginTop: 2,
  },
});
