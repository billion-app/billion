/**
 * Nacho's four-choice reply sheet (#640): a sheet from the bottom with the post
 * still in view and our four verbs spelled out. A gated verb shows its lock,
 * and asking for proof says how many asks are left today.
 */
import type { ReactNode } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, { Easing, FadeIn, SlideInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { ResponseVerb } from "@acme/validators";
import { ASK_PROOF_DAILY_CAP, GATED_KINDS } from "@acme/validators";

import type { GlyphName } from "./glyphs";
import type { Author } from "./ui";
import type { AppStringKey } from "~/i18n/app-strings";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { Glyph } from "./glyphs";
import { D, DebateSymbol, SYMBOL } from "./kit";
import { Avatar } from "./ui";

/** A short glide from below that settles where it lands, over a dark veil. */
export function BottomSheet({
  onClose,
  children,
}: {
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = useAppTranslation();
  const insets = useSafeAreaInsets();
  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose}>
      <View style={s.screen} accessibilityViewIsModal>
        <Animated.View entering={FadeIn.duration(180)} style={s.backdrop}>
          <Pressable
            style={{ flex: 1 }}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t("debate.cancel")}
            testID="debate-sheet-dismiss"
          />
        </Animated.View>
        <Animated.View
          entering={SlideInDown.duration(220).easing(Easing.out(Easing.cubic))}
          style={[s.panel, { paddingBottom: Math.max(insets.bottom, 16) }]}
        >
          <View style={s.grabber} />
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

/** Nacho's order: the friendly answers first, the challenge after. */
const CHOICES: {
  verb: ResponseVerb;
  color: string;
  glyph: GlyphName;
  title: AppStringKey;
  hint: AppStringKey;
}[] = [
  {
    verb: "back_up",
    glyph: "hold",
    color: "#30D158",
    title: "debate.replySheet.backUp",
    hint: "debate.replySheet.backUpHint",
  },
  {
    verb: "condition",
    glyph: "fork",
    color: D.text,
    title: "debate.replySheet.condition",
    hint: "debate.replySheet.conditionHint",
  },
  {
    verb: "challenge",
    glyph: "bolt",
    color: D.danger,
    title: "debate.replySheet.challenge",
    hint: "debate.replySheet.challengeHint",
  },
  {
    verb: "ask_proof",
    glyph: "search",
    color: D.text,
    title: "debate.replySheet.askProof",
    hint: "debate.replySheet.askProofHint",
  },
];

export interface ReplyTarget {
  id: string;
  author: Author;
  name: string;
  body: string;
}

export function ReplySheet({
  target,
  locked,
  askProofLeft,
  onVerb,
  onClose,
}: {
  target: ReplyTarget;
  /** Signed in but not past the skills check: gated verbs show a lock. */
  locked: boolean;
  askProofLeft: number | null;
  onVerb: (verb: ResponseVerb) => void;
  onClose: () => void;
}) {
  const { t } = useAppTranslation();
  const { fontScale } = useWindowDimensions();
  return (
    <BottomSheet onClose={onClose}>
      <View style={s.quoted}>
        <Avatar author={target.author} size={36} />
        <View style={s.words}>
          <Text style={s.name} numberOfLines={1} maxFontSizeMultiplier={1.6}>
            {t("debate.replySheet.to", { name: target.name })}
          </Text>
          <Text
            style={s.body}
            numberOfLines={fontScale > 1.4 ? 2 : 3}
            maxFontSizeMultiplier={1.6}
          >
            {target.body}
          </Text>
        </View>
      </View>
      {CHOICES.map((choice) => {
        const gated = locked && GATED_KINDS.has(choice.verb);
        const left = choice.verb === "ask_proof" ? askProofLeft : null;
        const title = t(choice.title);
        const hint =
          left === null
            ? t(choice.hint)
            : `${t(choice.hint)} · ${t("debate.bar.askLeft", { left, cap: ASK_PROOF_DAILY_CAP })}`;
        return (
          <Pressable
            key={choice.verb}
            style={({ pressed }) => [s.choice, pressed && s.pressed]}
            onPress={() => onVerb(choice.verb)}
            accessibilityRole="button"
            accessibilityLabel={`${title}. ${hint}`}
            accessibilityHint={gated ? t("debate.bar.locked") : undefined}
            testID={`debate-reply-${choice.verb}`}
          >
            <View style={[s.badge, { backgroundColor: `${choice.color}26` }]}>
              <Glyph name={choice.glyph} size={22} color={choice.color} />
            </View>
            <View style={s.words}>
              <Text style={s.title} maxFontSizeMultiplier={1.8}>
                {title}
              </Text>
              <Text style={s.hint} maxFontSizeMultiplier={1.8}>
                {hint}
              </Text>
            </View>
            {gated ? (
              <DebateSymbol name={SYMBOL.lock} size={13} color={D.soft} />
            ) : (
              <Glyph name="go" size={14} color={D.soft} />
            )}
          </Pressable>
        );
      })}
    </BottomSheet>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, justifyContent: "flex-end" },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(0,0,0,0.66)",
  },
  panel: {
    backgroundColor: "#19191B",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: D.edge,
    paddingTop: 8,
    paddingHorizontal: 16,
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
  name: { color: D.name, fontSize: 15, lineHeight: 20, fontWeight: "600" },
  body: { color: D.text, fontSize: 15, lineHeight: 21, fontWeight: "500" },
  choice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 72,
    paddingVertical: 8,
  },
  pressed: { opacity: 0.55 },
  badge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { color: D.name, fontSize: 17, fontWeight: "600" },
  hint: { color: D.soft, fontSize: 13, lineHeight: 18, fontWeight: "500" },
});
