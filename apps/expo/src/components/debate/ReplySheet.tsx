/**
 * Choosing how to answer a claim: a sheet from the bottom with the claim still
 * in view, and the two choices spelled out.
 */
import type { SymbolViewProps } from "expo-symbols";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import Reanimated, {
  Easing,
  FadeIn,
  SlideInDown,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SymbolView } from "expo-symbols";

import type { DebateClaim } from "~/hooks/useDebate";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { sf } from "~/styles";
import { claimName } from "./ClaimPost";
import { D, Face, Glyph } from "./parts";

function Choice({
  symbol,
  color,
  title,
  hint,
  onPress,
  testID,
}: {
  symbol: SymbolViewProps["name"];
  color: string;
  title: string;
  hint: string;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Pressable
      style={({ pressed }) => [s.choice, pressed && s.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${hint}`}
      testID={testID}
    >
      <View style={[s.badge, { backgroundColor: `${color}26` }]}>
        <SymbolView
          name={symbol}
          size={22}
          tintColor={color}
          resizeMode="scaleAspectFit"
          fallback={<View style={[s.dot, { backgroundColor: color }]} />}
        />
      </View>
      <View style={s.words}>
        <Text style={s.title}>{title}</Text>
        <Text style={s.hint}>{hint}</Text>
      </View>
      <Glyph name="go" size={14} color={D.soft} />
    </Pressable>
  );
}

export function ReplySheet({
  claim,
  onSupport,
  onChallenge,
  onAssumption,
  onCondition,
  onAskProof,
  onAddProof,
  onClose,
}: {
  claim: DebateClaim;
  onSupport: () => void;
  onChallenge: () => void;
  onAssumption: () => void;
  onCondition: () => void;
  onAskProof: () => void;
  onAddProof: () => void;
  onClose: () => void;
}) {
  const { t } = useAppTranslation();
  const insets = useSafeAreaInsets();
  const name = claimName(claim, t);

  return (
    // Each part moves by itself: fading the whole modal would let the page show
    // through the sheet while it rises.
    <Modal transparent visible animationType="none" onRequestClose={onClose}>
      <View style={s.screen} accessibilityViewIsModal>
        <Reanimated.View entering={FadeIn.duration(180)} style={s.backdrop}>
          <Pressable
            style={{ flex: 1 }}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t("debate.cancel")}
            testID="debate-reply-dismiss"
          />
        </Reanimated.View>
        <Reanimated.View
          // A short glide that settles where it lands: no spring, no bounce.
          entering={SlideInDown.duration(220).easing(Easing.out(Easing.cubic))}
          style={[s.panel, { paddingBottom: Math.max(insets.bottom, 16) }]}
        >
          <View style={s.grabber} />
          <View style={s.quoted}>
            <Face
              name={claim.author?.name ?? null}
              mascot={claim.author?.mascot}
              billion={claim.byBillion}
              size={36}
            />
            <View style={s.words}>
              <Text style={s.name} numberOfLines={1}>
                {t("debate.replyTo", { name })}
              </Text>
              <Text style={s.body} numberOfLines={3}>
                {claim.body}
              </Text>
            </View>
          </View>
          <Choice
            symbol="plus.bubble.fill"
            color={D.yes}
            title={t("debate.reply.support")}
            hint={t("debate.reply.supportHint")}
            onPress={onSupport}
            testID="debate-reply-support"
          />
          <Choice
            symbol="plus.forwardslash.minus"
            color={D.text}
            title={t("debate.reply.condition")}
            hint={t("debate.reply.conditionHint")}
            onPress={onCondition}
            testID="debate-reply-condition"
          />
          {/* A writer cannot challenge their own claim. */}
          {claim.mine ? null : (
            <>
              <Choice
                symbol="exclamationmark.bubble.fill"
                color={D.no}
                title={t("debate.reply.challenge")}
                hint={t("debate.reply.challengeHint")}
                onPress={onChallenge}
                testID="debate-reply-challenge"
              />
              <Choice
                symbol="questionmark.bubble.fill"
                color={D.text}
                title={t("debate.reply.assumption")}
                hint={t("debate.reply.assumptionHint")}
                onPress={onAssumption}
                testID="debate-reply-assumption"
              />
            </>
          )}
          {claim.canProve ? (
            <Choice
              symbol="doc.text.magnifyingglass"
              color={D.text}
              title={t(
                claim.mine
                  ? "debate.reply.addProof"
                  : claim.askedProof
                    ? "debate.reply.proofStop"
                    : "debate.reply.proof",
              )}
              hint={t(
                claim.mine
                  ? "debate.reply.addProofHint"
                  : claim.askedProof
                    ? "debate.reply.proofStopHint"
                    : "debate.reply.proofHint",
              )}
              onPress={claim.mine ? onAddProof : onAskProof}
              testID="debate-reply-proof"
            />
          ) : null}
        </Reanimated.View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, justifyContent: "flex-end" },
  backdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(0,0,0,0.66)",
  },
  panel: {
    backgroundColor: "#19191B",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: D.edge,
    paddingTop: 8,
    paddingHorizontal: D.page,
  },
  grabber: {
    alignSelf: "center",
    width: 36,
    height: 5,
    borderRadius: 3,
    backgroundColor: D.edge,
    marginBottom: 16,
  },
  quoted: {
    flexDirection: "row",
    gap: 12,
    paddingBottom: 16,
    marginBottom: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.line,
  },
  words: { flex: 1, gap: 2 },
  name: { ...sf.semibold, fontSize: 15, lineHeight: 20, color: D.name },
  body: { ...sf.medium, fontSize: 15, lineHeight: 21, color: D.text },
  choice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 72,
  },
  pressed: { opacity: 0.55 },
  badge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  dot: { width: 12, height: 12, borderRadius: 6 },
  title: { ...sf.semibold, fontSize: 17, color: D.name },
  hint: { ...sf.medium, fontSize: 13, lineHeight: 18, color: D.soft },
});
