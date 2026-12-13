/**
 * What a reply is and what it asks: its kind in the past tense, the words it
 * answers, and the buttons for a reader who owes it an answer. The buttons are
 * the same wherever the turn shows, in the thread or in Your turn.
 */
import { Pressable, StyleSheet, Text, View } from "react-native";

import type {
  DebatePostNoun,
  DebateReplyKind,
  DebateTurnButton,
  DebateTurnKind,
} from "@acme/validators/debate";
import { DEBATE_TURN_BUTTONS } from "@acme/validators/debate";

import type { DebateMap } from "~/hooks/useDebate";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { sf } from "~/styles";
import { ageOf } from "~/utils/debate-map";
import { D, Face, TextButton } from "./parts";

/** Red and green say only "challenged" and "backed up"; the rest stay quiet. */
export const KIND_COLOR: Record<DebateReplyKind, string> = {
  challenged: D.challenge,
  backed_up: D.backUp,
  condition: D.soft,
  proof: D.soft,
};

export function KindLabel({ kind }: { kind: DebateReplyKind }) {
  const { t } = useAppTranslation();
  return (
    <Text style={[s.kind, { color: KIND_COLOR[kind] }]} numberOfLines={1}>
      {t(`debate.did.${kind}`)}
    </Text>
  );
}

/**
 * Quoted words behind a bar, so they never pass for the reply itself. One
 * look, in the thread and in Your turn.
 */
export function QuoteBar({ text }: { text: string }) {
  return (
    <View style={s.on}>
      <Text style={s.onText} numberOfLines={3}>
        {text}
      </Text>
    </View>
  );
}

/** The words of the target that a reply answers. */
export function OnQuote({
  quote,
  lead,
}: {
  quote: string | null | undefined;
  /** What a challenge disputes, said before the words it disputes. */
  lead?: string;
}) {
  const { t } = useAppTranslation();
  if (!quote && !lead) return null;
  return (
    <QuoteBar
      text={[lead, quote ? t("debate.onQuote", { quote }) : null]
        .filter(Boolean)
        .join(" · ")}
    />
  );
}

export function TurnButtons({
  kind,
  noun,
  onPress,
}: {
  kind: DebateTurnKind;
  /** What the reader's own post is, for "Concede my challenge". */
  noun: DebatePostNoun;
  onPress: (button: DebateTurnButton) => void;
}) {
  const { t } = useAppTranslation();
  const buttons: readonly DebateTurnButton[] = DEBATE_TURN_BUTTONS[kind];
  return (
    <View style={s.buttons}>
      {buttons.map((button) => {
        const label =
          button === "add_proof"
            ? t("debate.reply.addProof")
            : button === "challenge"
              ? t("debate.turn.challenge")
              : t(`debate.turn.concede.${noun}`);
        return (
          <Pressable
            key={button}
            onPress={() => onPress(button)}
            accessibilityRole="button"
            accessibilityLabel={label}
            testID={`debate-turn-${button}`}
            style={({ pressed }) => [
              s.button,
              button === "add_proof" && s.primary,
              pressed && { opacity: 0.6 },
            ]}
          >
            <Text
              style={[
                s.buttonText,
                button === "add_proof" && { color: "#000000" },
              ]}
            >
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A request for proof, set in the thread like any other reply. */
export function ProofAskPost({
  request,
  owed,
  onAddProof,
  onTakeBack,
}: {
  request: DebateMap["proofRequests"][number];
  /** The reader wrote the claim being asked about. */
  owed: boolean;
  onAddProof: () => void;
  onTakeBack: () => void;
}) {
  const { t } = useAppTranslation();
  const age = ageOf(request.createdAt);
  return (
    <View
      // A request on a conceded claim recedes with the rest of its thread.
      style={[s.post, request.closed && { opacity: 0.5 }]}
      testID="debate-proof-ask"
    >
      <Face name={request.name} mascot={request.mascot} size={36} />
      <View style={{ flex: 1 }}>
        <View style={s.head}>
          <Text style={s.name}>
            {request.mine ? t("debate.you") : (request.name ?? "")}
          </Text>
          <KindLabel kind="proof" />
          <View style={{ flex: 1 }} />
          <Text style={s.age}>
            {age.unit === "now"
              ? t("debate.now")
              : t(`debate.${age.unit}`, { count: age.count })}
          </Text>
          {/* Holds the place of a claim's menu, so the times line up. */}
          <View style={{ width: 15 }} />
        </View>
        <OnQuote quote={request.quote} />
        {request.note ? <Text style={s.words}>{request.note}</Text> : null}
        {request.closed ? null : owed ? (
          <TurnButtons kind="proof" noun="point" onPress={onAddProof} />
        ) : request.mine ? (
          <TextButton
            label={t("debate.reply.proofStop")}
            onPress={onTakeBack}
            color={D.soft}
            style={{ fontSize: 13 }}
            testID="debate-proof-take-back"
          />
        ) : null}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  kind: { ...sf.medium, fontSize: 15, color: D.soft, flexShrink: 1 },
  on: {
    marginTop: 6,
    paddingLeft: 10,
    borderLeftWidth: 2,
    borderLeftColor: D.thread,
  },
  onText: { ...sf.medium, fontSize: 13, lineHeight: 18, color: D.soft },
  buttons: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  button: {
    justifyContent: "center",
    minHeight: 34,
    paddingHorizontal: 14,
    borderRadius: 17,
    backgroundColor: D.field,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: D.edge,
  },
  primary: { backgroundColor: D.text, borderColor: D.text },
  buttonText: { ...sf.semibold, fontSize: 13, color: D.text },
  post: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: D.page,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.line,
  },
  head: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 20 },
  name: { ...sf.semibold, fontSize: 15, lineHeight: 20, color: D.name },
  age: { ...sf.medium, fontSize: 15, color: D.soft },
  words: {
    ...sf.medium,
    fontSize: 15,
    lineHeight: 21,
    color: D.text,
    marginTop: 4,
  },
});
