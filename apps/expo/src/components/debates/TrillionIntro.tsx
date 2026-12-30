/**
 * One post and one challenge, drawn with the same parts as a real thread, so
 * the first debate a reader opens looks like the one they learned from.
 */
import { StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";

import type { Author } from "../debate/ui";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { D } from "../debate/kit";
import {
  ArgumentHead,
  PostBody,
  QuoteBar,
  VERB_PAST,
  VerbPast,
} from "../debate/Post";
import { MoveRow, Rail, ReplyMove, rowStyles, Thumbs } from "../debate/Row";
import { rise, StepFrame } from "./StepFrame";

const person = (name: string, mascot: "drop" | "heart"): Author => ({
  kind: "person",
  id: name,
  name,
  mascot,
  isYou: false,
  checkPassedAt: null,
});
const DEVON = person("Devon", "drop");
const MAYA = person("Maya", "heart");
const nothing = () => undefined;

/** The buttons under a post, for show: a screen reader skips them. */
function Moves({ id, replies }: { id: string; replies: number }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <MoveRow>
        <Thumbs postId={id} position={null} />
        <ReplyMove postId={id} count={replies} onPress={nothing} />
      </MoveRow>
    </View>
  );
}

export function TrillionIntro({ onContinue }: { onContinue: () => void }) {
  const { t } = useAppTranslation();
  const claim = t("trillionWelcome.claim");
  const quoted = t("trillionWelcome.quoted");
  const reply = t("trillionWelcome.reply");
  const start = claim.indexOf(quoted);

  return (
    <StepFrame
      title={t("trillionWelcome.exampleTitle")}
      action={t("trillionWelcome.continue")}
      onAction={onContinue}
      accent={D.accent}
      testID="trillion-intro"
    >
      <View style={s.thread}>
        <View style={s.topic}>
          <Text style={s.label} maxFontSizeMultiplier={1.5}>
            {t("trillionWelcome.example")}
          </Text>
          <Text style={s.question} maxFontSizeMultiplier={1.5}>
            {t("trillionWelcome.question")}
          </Text>
        </View>

        {/* A picture of a thread: its buttons do nothing here. */}
        <View
          pointerEvents="none"
          accessible
          accessibilityLabel={`Devon. ${t("debate.side.yes")}. ${claim}`}
        >
          <ArgumentHead
            author={DEVON}
            side="yes"
            about={null}
            body={claim}
            removed={false}
            flash={{
              start,
              end: start + quoted.length,
              key: "example",
              held: true,
            }}
          >
            <Moves id="example-claim" replies={1} />
          </ArgumentHead>
        </View>

        <Animated.View
          entering={rise(6)}
          pointerEvents="none"
          style={[rowStyles.post, s.reply]}
          accessible
          accessibilityLabel={`Maya ${t(VERB_PAST.challenge)}. ${t(
            "debate.onQuote",
            { quote: quoted },
          )}. ${reply}`}
        >
          <Rail author={MAYA} />
          <View style={rowStyles.body}>
            <Text style={s.who} maxFontSizeMultiplier={1.8}>
              <Text style={rowStyles.name}>Maya</Text>{" "}
              <VerbPast kind="challenge" />
            </Text>
            <QuoteBar text={quoted} />
            <PostBody text={reply} />
            <Moves id="example-reply" replies={0} />
          </View>
        </Animated.View>
      </View>
    </StepFrame>
  );
}

const s = StyleSheet.create({
  // Post rows bring their own margins, so the thread runs edge to edge.
  thread: { marginHorizontal: -20 },
  topic: { paddingHorizontal: 16, paddingBottom: 8 },
  label: { color: D.muted, fontSize: 13, fontWeight: "600" },
  question: {
    marginTop: 4,
    color: D.text,
    fontSize: 20,
    lineHeight: 26,
    fontWeight: "700",
  },
  who: { fontSize: 15, lineHeight: 20 },
  reply: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: D.line },
});
