import { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated from "react-native-reanimated";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation } from "@tanstack/react-query";
import { TRPCClientError } from "@trpc/client";

import { refreshDebates } from "~/components/debate/actions";
import {
  D,
  DebateSymbol,
  fadeIn,
  haptic,
  SYMBOL,
} from "~/components/debate/kit";
import {
  canSendMissing,
  MAX_MISSING_CHARS,
  MISSING_LISTS,
  missingOptionInput,
} from "~/components/debate/model/missing-option";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { trpc } from "~/utils/api";
import { getAppBuildNumber, getAppVersion } from "~/utils/app-version";

/**
 * "Something missing?": one text field and Send in the header. A fixed list
 * sends a note to Billion; the report list files a report with the reason
 * "other" and the same text.
 */
export default function MissingOptionSheet() {
  const params = useLocalSearchParams<{ list?: string; targetId?: string }>();
  const list = MISSING_LISTS.find((l) => l === params.list);
  const targetId = params.targetId ?? "";
  const isReport = list === "report";
  const { t } = useAppTranslation();
  const router = useRouter();
  const [text, setText] = useState("");
  const closing = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(closing.current), []);

  const sent = () => {
    haptic.commit();
    AccessibilityInfo.announceForAccessibility(t("debate.missing.thanks"));
    closing.current = setTimeout(() => router.back(), 1100);
  };
  const feedback = useMutation(trpc.feedback.submit.mutationOptions());
  const report = useMutation(
    trpc.debate.report.mutationOptions({
      // A third report hides the post from the list under this sheet.
      onSuccess: () => void refreshDebates(),
    }),
  );
  const outcome = { onSuccess: sent, onError: () => haptic.error() };
  const send = isReport ? report : feedback;
  const ready = !!list && canSendMissing(text) && !send.isPending;

  const submit = () => {
    if (!list || !ready) return;
    if (list === "report")
      report.mutate(
        { postId: targetId, reason: "other", note: text.trim() },
        outcome,
      );
    else
      feedback.mutate(
        missingOptionInput(list, targetId, text, {
          appVersion: getAppVersion(),
          buildNumber: getAppBuildNumber(),
          platform: Platform.OS,
        }),
        outcome,
      );
  };

  const disabled = !ready || send.isSuccess;
  return (
    <View style={styles.sheet}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={8}
          style={styles.side}
          accessibilityRole="button"
          accessibilityLabel={t("debate.missing.close")}
        >
          <DebateSymbol name={SYMBOL.close} size={17} color={D.secondary} />
        </Pressable>
        <Text
          style={styles.title}
          accessibilityRole="header"
          maxFontSizeMultiplier={1.6}
        >
          {t(isReport ? "debate.missing.otherTitle" : "debate.missing.title")}
        </Text>
        <Pressable
          disabled={disabled}
          onPress={submit}
          style={[
            styles.side,
            styles.send,
            disabled && styles.idle,
            // Sent: nothing left to press, but keep the title where it was.
            send.isSuccess && styles.gone,
          ]}
          accessibilityElementsHidden={send.isSuccess}
          importantForAccessibility={
            send.isSuccess ? "no-hide-descendants" : "auto"
          }
          accessibilityRole="button"
          accessibilityState={{ disabled, busy: send.isPending }}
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
      {send.isSuccess ? (
        <Animated.View
          entering={fadeIn}
          style={styles.thanks}
          accessibilityLiveRegion="polite"
        >
          <DebateSymbol name="checkmark.circle.fill" size={28} color={D.text} />
          <Text style={styles.thanksText}>{t("debate.missing.thanks")}</Text>
        </Animated.View>
      ) : (
        <View style={styles.body}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={t(
              isReport
                ? "debate.missing.otherPlaceholder"
                : "debate.missing.placeholder",
            )}
            placeholderTextColor={D.faint}
            multiline
            autoFocus
            maxLength={MAX_MISSING_CHARS}
            selectionColor={D.accent}
            style={styles.input}
            accessibilityLabel={t(
              isReport ? "debate.missing.otherTitle" : "debate.missing.title",
            )}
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
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: D.sheet },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 12,
  },
  side: { minHeight: 44, minWidth: 44, justifyContent: "center" },
  title: {
    flex: 1,
    color: D.text,
    fontSize: 17,
    fontWeight: "600",
    textAlign: "center",
  },
  send: {
    paddingHorizontal: 16,
    borderRadius: 22,
    backgroundColor: D.text,
    alignItems: "center",
  },
  idle: { opacity: 0.35 },
  gone: { opacity: 0 },
  sendText: { color: D.onAccent, fontSize: 15, fontWeight: "700" },
  body: { paddingHorizontal: 16, gap: 10 },
  input: {
    minHeight: 120,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#3A3A3C",
    padding: 12,
    color: D.text,
    fontSize: 16,
    lineHeight: 22,
    textAlignVertical: "top",
  },
  error: { color: D.danger, fontSize: 14, lineHeight: 19 },
  thanks: { alignItems: "center", gap: 10, paddingVertical: 40 },
  thanksText: { color: D.text, fontSize: 16, textAlign: "center" },
});
