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
import { claimName, responsesUnder } from "./ClaimPost";
import { mascotColor } from "./Mascot";
import { BottomSheet, D, Face, Sheet, SolidButton } from "./parts";
import { KindLabel } from "./Turns";

type Record_ = NonNullable<DebateClaim["author"]>["record"];

/**
 * Each fact with an Apple symbol. They share one quiet tint: colour in a debate
 * is kept for the two answers, the kinds of reply and what waits on the reader.
 */
export function recordFacts(record: Record_, t: AppTranslate) {
  return [
    {
      symbol: "bubble.left.and.bubble.right.fill",
      label: t("debate.record.answered"),
      hint: t("debate.record.answered.hint"),
      value: record.challenged
        ? t("debate.record.of", {
            answered: record.answered,
            total: record.challenged,
          })
        : t("debate.record.none"),
    },
    {
      symbol: "checkmark.seal.fill",
      label: t("debate.record.quotes"),
      hint: t("debate.record.quotes.hint"),
      value: String(record.checkedQuotes),
    },
    {
      symbol: "arrow.triangle.2.circlepath",
      label: t("debate.record.minds"),
      hint: t("debate.record.minds.hint"),
      value: String(record.changedMinds),
    },
    {
      symbol: "flag.fill",
      label: t("debate.record.gaveUp"),
      hint: t("debate.record.gaveUp.hint"),
      value: String(record.gaveUp),
    },
    {
      symbol: "equal.circle.fill",
      label: t("debate.record.consistency"),
      hint: t("debate.record.consistency.hint"),
      value:
        record.positions < 5
          ? t("debate.record.tooFew")
          : record.openClashes
            ? t("debate.record.clashes", { count: record.openClashes })
            : t("debate.record.consistent"),
    },
  ] as const;
}

export function RecordRows({
  record,
  compact,
}: {
  record: Record_;
  /** Plain rows with each label explained, for a page that holds more. */
  compact?: boolean;
}) {
  const { t } = useAppTranslation();
  if (compact)
    return (
      <View style={s.compactFacts}>
        {recordFacts(record, t).map((fact) => (
          <View key={fact.label} style={s.compactFact} accessible>
            <View style={{ flex: 1 }}>
              <Text style={s.compactLabel}>{fact.label}</Text>
              <Text style={s.compactHint}>{fact.hint}</Text>
            </View>
            <Text style={s.compactValue}>{fact.value}</Text>
          </View>
        ))}
      </View>
    );
  return (
    <View style={s.facts}>
      {recordFacts(record, t).map((fact) => (
        <View key={fact.label} style={s.fact} accessible>
          <View style={s.badge}>
            <SymbolView
              name={fact.symbol}
              size={20}
              tintColor={D.soft}
              resizeMode="scaleAspectFit"
              // Elsewhere the disc stands alone.
              fallback={<View style={s.dot} />}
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
 * Conceding a claim. It is final, so a short sheet says what closes with it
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
      <BottomSheet onClose={onClose}>
        <Text style={s.question} accessibilityRole="header">
          {t("debate.giveUpTitle")}
        </Text>
        <Text style={s.effect}>{t("debate.giveUpBody")}</Text>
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
              <Text style={s.optionBody} numberOfLines={3}>
                {reply.body}
              </Text>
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
      </BottomSheet>
    );

  const because = repliers.find(({ reply }) => reply.id === choice.id);
  // Every reply under the claim closes with it, requests for proof included.
  const under = responsesUnder(claim);
  const persuader = because?.reply.author?.name;
  return (
    <BottomSheet onClose={onClose} dismissTestID="debate-concede-dismiss">
      <Text style={s.question} accessibilityRole="header">
        {t(`debate.concede.title.${claim.noun}`)}
      </Text>
      {because ? (
        <View style={s.quoted}>
          <Face
            name={because.reply.author?.name ?? null}
            mascot={because.reply.author?.mascot}
            billion={because.reply.byBillion}
            size={36}
          />
          <View style={{ flex: 1, gap: 2 }}>
            <View style={s.quotedHead}>
              <Text style={s.optionName}>{claimName(because.reply, t)}</Text>
              <KindLabel
                kind={
                  because.link.relation === "condition"
                    ? "condition"
                    : "challenged"
                }
              />
            </View>
            <Text style={s.optionBody} numberOfLines={4}>
              {because.reply.body}
            </Text>
          </View>
        </View>
      ) : null}
      {/* What conceding means, in the reader's terms, before what it closes. */}
      <Text style={[s.effect, s.means]}>
        {persuader
          ? `${t(`debate.concede.means.${claim.noun}`, { name: persuader })} ${t("debate.concede.credit", { name: persuader })}`
          : t(`debate.concede.meansAlone.${claim.noun}`)}
      </Text>
      <Text style={s.effect}>
        {under
          ? t(`debate.concede.body.${claim.noun}`, { count: under })
          : t(`debate.concede.alone.${claim.noun}`)}
      </Text>
      <View style={s.answers}>
        <Pressable
          style={({ pressed }) => [s.keep, pressed && { opacity: 0.6 }]}
          onPress={onClose}
          accessibilityRole="button"
          testID="debate-concede-cancel"
        >
          <Text style={s.keepText}>{t("debate.cancel")}</Text>
        </Pressable>
        {/* White, not red: red in a debate only ever means a challenge. */}
        <SolidButton
          label={t("debate.concede.confirm")}
          onPress={() => {
            actions.concede.mutate({
              claimId: claim.id,
              becauseId: because?.reply.id,
            });
            onClose();
          }}
          style={{ flex: 1 }}
          testID="debate-concede-confirm"
        />
      </View>
    </BottomSheet>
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
    backgroundColor: D.field,
    alignItems: "center",
    justifyContent: "center",
  },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: D.soft },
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
  question: { ...sf.semibold, fontSize: 18, color: D.text, paddingBottom: 12 },
  quoted: {
    flexDirection: "row",
    gap: 12,
    paddingBottom: 16,
    marginBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.line,
  },
  quotedHead: { flexDirection: "row", alignItems: "center", gap: 6 },
  effect: { ...sf.medium, fontSize: 15, lineHeight: 21, color: D.soft },
  means: { color: D.text, paddingBottom: 8 },
  compactFacts: { paddingHorizontal: D.page },
  compactFact: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.line,
  },
  compactLabel: { ...sf.medium, fontSize: 15, lineHeight: 20, color: D.text },
  compactHint: { ...sf.medium, fontSize: 13, lineHeight: 18, color: D.soft },
  compactValue: { ...sf.semibold, fontSize: 15, color: D.name },
  answers: { flexDirection: "row", gap: 10, paddingTop: 20, paddingBottom: 4 },
  keep: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: D.edge,
    alignItems: "center",
    justifyContent: "center",
  },
  keepText: { ...sf.semibold, fontSize: 16, color: D.text },
  option: {
    flexDirection: "row",
    gap: 12,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: D.line,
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
