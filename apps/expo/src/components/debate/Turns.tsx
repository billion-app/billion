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

export function KindLabel({
  kind,
  detail,
}: {
  kind: DebateReplyKind;
  /** A quiet second detail, such as what a challenge disputes. */
  detail?: string;
}) {
  const { t } = useAppTranslation();
  return (
    <Text style={s.kind} numberOfLines={1}>
      <Text style={{ color: KIND_COLOR[kind] }}>{t(`debate.did.${kind}`)}</Text>
      {detail ? ` · ${detail}` : ""}
    </Text>
  );
}

/** The words of the target that a reply answers. */
export function OnQuote({ quote }: { quote: string | null | undefined }) {
  const { t } = useAppTranslation();
  if (!quote) return null;
  return (
    <View style={s.on}>
      <Text style={s.onText} numberOfLines={3}>
        {t("debate.onQuote", { quote })}
      </Text>
    </View>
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
  dim,
  onAddProof,
  onTakeBack,
}: {
  request: DebateMap["proofRequests"][number];
  /** The reader wrote the claim being asked about. */
  owed: boolean;
  dim?: boolean;
  onAddProof: () => void;
  onTakeBack: () => void;
}) {
  const { t } = useAppTranslation();
  const age = ageOf(request.createdAt);
  return (
    <View style={[s.post, dim && { opacity: 0.5 }]} testID="debate-proof-ask">
      <Face name={request.name} mascot={request.mascot} size={36} />
      <View style={{ flex: 1 }}>
        <View style={s.head}>
          <Text style={s.name} numberOfLines={1}>
            {request.mine ? t("debate.you") : (request.name ?? "")}
          </Text>
          <KindLabel kind="proof" />
          <View style={{ flex: 1 }} />
          <Text style={s.age}>
            {age.unit === "now"
              ? t("debate.now")
              : t(`debate.${age.unit}`, { count: age.count })}
          </Text>
        </View>
        <OnQuote quote={request.quote} />
        {request.note ? <Text style={s.words}>{request.note}</Text> : null}
        {owed ? (
          <>
            <Text style={s.due}>{t("debate.turn.waiting")}</Text>
            <TurnButtons kind="proof" noun="point" onPress={onAddProof} />
          </>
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
  due: { ...sf.semibold, fontSize: 13, color: D.due, marginTop: 8 },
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
