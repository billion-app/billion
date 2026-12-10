import type { RefObject } from "react";
import { useRef, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated from "react-native-reanimated";
import { useMutation } from "@tanstack/react-query";
import { TRPCClientError } from "@trpc/client";

import type { MissingList } from "~/components/debate/model/missing-option";
import { D, DebateSymbol, fadeIn, haptic } from "~/components/debate/kit";
import {
  canSendMissing,
  MAX_MISSING_CHARS,
  missingOptionInput,
} from "~/components/debate/model/missing-option";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { trpc } from "~/utils/api";
import { getAppBuildNumber, getAppVersion } from "~/utils/app-version";

/**
 * A quiet last row for a fixed list of choices: tapping it lets someone say
 * "you missed an option". `list` and `targetId` (the debate or post) travel
 * with the message so Billion knows which list it was.
 */
export function MissingOptionRow({
  list,
  targetId,
  scrollRef,
}: {
  list: MissingList;
  targetId: string;
  /** The ScrollView holding this row, so the opened field scrolls clear of the keyboard. */
  scrollRef?: RefObject<ScrollView | null>;
}) {
  const box = useRef<View>(null);
  return (
    <View ref={box}>
      <MissingOptionBody
        list={list}
        targetId={targetId}
        onOpen={() => {
          const reveal = () => {
            const scroll = scrollRef?.current;
            const content = scroll?.getNativeScrollRef();
            if (scroll && content)
              box.current?.measureLayout(content, (_x, y) =>
                scroll.scrollTo({ y: Math.max(0, y - 16), animated: true }),
              );
          };
          // The keyboard's inset must exist before the scroll, or it clamps
          // short. When it is already up, no show event will come.
          if (Keyboard.isVisible()) return void setTimeout(reveal, 100);
          const subscription = Keyboard.addListener("keyboardDidShow", () => {
            subscription.remove();
            reveal();
          });
          setTimeout(() => subscription.remove(), 1500);
        }}
      />
    </View>
  );
}

function MissingOptionBody({
  list,
  targetId,
  onOpen,
}: {
  list: MissingList;
  targetId: string;
  onOpen: () => void;
}) {
  const { t } = useAppTranslation();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const send = useMutation(
    trpc.feedback.submit.mutationOptions({
      onSuccess: () => {
        haptic.tap();
        AccessibilityInfo.announceForAccessibility(t("debate.missing.thanks"));
      },
      onError: () => haptic.error(),
    }),
  );

  if (send.isSuccess)
    return (
      <Animated.View
        entering={fadeIn}
        style={styles.thanks}
        accessibilityLiveRegion="polite"
      >
        <DebateSymbol name="checkmark.circle.fill" size={16} color={D.muted} />
        <Text style={styles.thanksText}>{t("debate.missing.thanks")}</Text>
      </Animated.View>
    );

  if (!open)
    return (
      <Pressable
        onPress={() => {
          haptic.tap();
          setOpen(true);
          onOpen();
        }}
        hitSlop={6}
        style={styles.row}
        accessibilityRole="button"
        accessibilityLabel={t("debate.missing.row")}
      >
        <Text style={styles.rowText}>{t("debate.missing.row")}</Text>
      </Pressable>
    );

  const ready = canSendMissing(text) && !send.isPending;
  return (
    <Animated.View entering={fadeIn} style={styles.form}>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder={t("debate.missing.placeholder")}
        placeholderTextColor={D.faint}
        multiline
        autoFocus
        maxLength={MAX_MISSING_CHARS}
        selectionColor={D.accent}
        style={styles.input}
        accessibilityLabel={t("debate.missing.row")}
      />
      {send.isError ? (
        <Text
          style={styles.error}
          accessibilityLiveRegion="polite"
          maxFontSizeMultiplier={1.6}
        >
          {send.error instanceof TRPCClientError && !send.error.data
            ? t("debate.missing.offline")
            : t("debate.missing.failed")}
        </Text>
      ) : null}
      <View style={styles.actions}>
        <Pressable
          onPress={() => setOpen(false)}
          hitSlop={8}
          style={styles.cancel}
          accessibilityRole="button"
        >
          <Text style={styles.cancelText} maxFontSizeMultiplier={1.6}>
            {t("debate.missing.cancel")}
          </Text>
        </Pressable>
        <Pressable
          disabled={!ready}
          onPress={() =>
            send.mutate(
              missingOptionInput(list, targetId, text, {
                appVersion: getAppVersion(),
                buildNumber: getAppBuildNumber(),
                platform: Platform.OS,
              }),
            )
          }
          style={[styles.send, !ready && styles.sendIdle]}
          accessibilityRole="button"
          accessibilityState={{ disabled: !ready, busy: send.isPending }}
          accessibilityLabel={
            send.isPending
              ? t("debate.missing.sending")
              : send.isError
                ? t("debate.missing.retry")
                : t("debate.missing.send")
          }
        >
          {send.isPending ? (
            <ActivityIndicator color={D.onAccent} />
          ) : (
            <Text style={styles.sendText} maxFontSizeMultiplier={1.6}>
              {send.isError
                ? t("debate.missing.retry")
                : t("debate.missing.send")}
            </Text>
          )}
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 44, justifyContent: "center", paddingHorizontal: 4 },
  rowText: { color: D.muted, fontSize: 14 },
  form: { marginTop: 8, gap: 10 },
  input: {
    minHeight: 64,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#3A3A3C",
    padding: 12,
    color: D.text,
    fontSize: 15,
    lineHeight: 21,
    textAlignVertical: "top",
  },
  error: { color: D.danger, fontSize: 14, lineHeight: 19 },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: 16,
  },
  cancel: { minHeight: 44, justifyContent: "center" },
  cancelText: { color: D.secondary, fontSize: 15 },
  send: {
    minWidth: 76,
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: 22,
    backgroundColor: D.text,
    alignItems: "center",
    justifyContent: "center",
  },
  sendIdle: { opacity: 0.35 },
  sendText: { color: D.onAccent, fontSize: 15, fontWeight: "700" },
  thanks: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 4,
  },
  thanksText: { color: D.muted, fontSize: 14 },
});
