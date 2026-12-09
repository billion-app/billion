/**
 * The sign-in sheet: why we're asking, then only the methods this server
 * accepts (`auth.methods`). Cancelling Apple or Discord is not an error.
 */
import type { SFSymbol } from "expo-symbols";
import { useEffect, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import Animated, { FadeIn, ReduceMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as AppleAuthentication from "expo-apple-authentication";
import * as Haptics from "expo-haptics";
import { useNetworkState } from "expo-network";
import { useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { FontAwesome6 } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";

import type { SignInOutcome } from "~/utils/sign-in";
import { Text } from "~/components/Themed";
import { Icon } from "~/components/ui/Icon";
import { accent } from "~/design/accent";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestPalette as P, sf } from "~/styles";
import { trpc } from "~/utils/api";
import { authClient } from "~/utils/auth";
import {
  signInWithApple,
  signInWithDevPassword,
  signInWithDiscord,
} from "~/utils/sign-in";
import { useOpenSignInRequest } from "./SignInRequest";

type Method = "apple" | "discord" | "devPassword";
type Status =
  | { kind: "idle" }
  | { kind: "working"; method: Method }
  | { kind: "failed"; message: string };

const appear = FadeIn.duration(220).reduceMotion(ReduceMotion.System);

function useAppleAvailable() {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    if (Platform.OS !== "ios") return;
    let current = true;
    void AppleAuthentication.isAvailableAsync().then((value) => {
      if (current) setAvailable(value);
    });
    return () => {
      current = false;
    };
  }, []);
  return available;
}

export function SignInSheet() {
  const { t } = useAppTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { reason, markSignedIn, settle } = useOpenSignInRequest();
  const network = useNetworkState();
  const offline =
    network.isConnected === false || network.isInternetReachable === false;
  const methods = useQuery(trpc.auth.methods.queryOptions());
  const appleAvailable = useAppleAvailable();
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => settle, [settle]);

  const offered = (methods.data ?? []).filter(
    (method) => method !== "apple" || appleAvailable,
  );
  const working = status.kind === "working";

  const run = async (method: Method, attempt: () => Promise<SignInOutcome>) => {
    if (working) return;
    setStatus({ kind: "working", method });
    let outcome: SignInOutcome;
    try {
      outcome = await attempt();
    } catch {
      outcome = { kind: "failed", reason: "unknown" };
    }
    if (outcome.kind === "cancelled") return setStatus({ kind: "idle" });
    if (outcome.kind === "failed") {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      const message =
        outcome.reason === "wrongPassword"
          ? t("account.devLogin.wrongPassword")
          : t("account.signIn.failed");
      AccessibilityInfo.announceForAccessibility(message);
      return setStatus({ kind: "failed", message });
    }
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const session = await authClient.getSession();
    const name = session.data?.user.name;
    if (name) {
      AccessibilityInfo.announceForAccessibility(
        t("account.signIn.signedIn", { name }),
      );
    }
    markSignedIn();
    router.back();
  };

  return (
    <ScrollView
      style={s.sheet}
      contentContainerStyle={[s.content, { paddingBottom: insets.bottom + 24 }]}
      keyboardShouldPersistTaps="handled"
      accessibilityViewIsModal
    >
      <View style={s.header}>
        <Text style={s.title} accessibilityRole="header">
          {t("account.signIn.title")}
        </Text>
        <Pressable
          style={s.close}
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel={t("account.signIn.close")}
          hitSlop={10}
        >
          <Icon name="close" size={15} color={P.inkOnNight} />
        </Pressable>
      </View>
      {reason ? <Text style={s.reason}>{reason}</Text> : null}
      <Text style={s.why}>{t("account.signIn.why")}</Text>

      {offline ? (
        <Notice symbol="wifi.slash" text={t("account.signIn.offline")} />
      ) : methods.isPending ? (
        <View
          style={s.loading}
          accessible
          accessibilityLabel={t("account.signIn.loading")}
        >
          <ActivityIndicator color={P.quiet} />
        </View>
      ) : methods.isError ? (
        <Animated.View entering={appear} style={s.group}>
          <Notice
            symbol="exclamationmark.circle"
            text={t("account.signIn.unreachable")}
          />
          <WhiteButton
            label={t("account.signIn.retry")}
            onPress={() => void methods.refetch()}
          />
        </Animated.View>
      ) : offered.length === 0 ? (
        <Notice symbol="info.circle" text={t("account.signIn.none")} />
      ) : (
        <Animated.View entering={appear} style={s.group}>
          {offered.includes("apple") ? (
            <View
              pointerEvents={working ? "none" : "auto"}
              style={working && s.dimmed}
            >
              <AppleAuthentication.AppleAuthenticationButton
                buttonType={
                  AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN
                }
                buttonStyle={
                  AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
                }
                cornerRadius={14}
                style={s.apple}
                onPress={() => void run("apple", signInWithApple)}
                accessibilityLabel={t("account.signIn.apple")}
              />
            </View>
          ) : null}
          {offered.includes("discord") ? (
            <WhiteButton
              label={t("account.signIn.discord")}
              icon={
                <FontAwesome6
                  name="discord"
                  iconStyle="brand"
                  size={18}
                  color="#000000"
                />
              }
              busy={status.kind === "working" && status.method === "discord"}
              disabled={working}
              onPress={() => void run("discord", signInWithDiscord)}
            />
          ) : null}
          {offered.includes("devPassword") ? (
            <View style={s.dev}>
              <Text style={s.devHeading}>{t("account.devLogin.heading")}</Text>
              <TextInput
                style={s.input}
                value={email}
                onChangeText={setEmail}
                placeholder={t("account.devLogin.email")}
                placeholderTextColor={P.quiet}
                accessibilityLabel={t("account.devLogin.email")}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                textContentType="emailAddress"
                editable={!working}
              />
              <TextInput
                style={s.input}
                value={password}
                onChangeText={setPassword}
                placeholder={t("account.devLogin.password")}
                placeholderTextColor={P.quiet}
                accessibilityLabel={t("account.devLogin.password")}
                secureTextEntry
                textContentType="password"
                editable={!working}
                onSubmitEditing={() =>
                  void run("devPassword", () =>
                    signInWithDevPassword(email.trim(), password),
                  )
                }
              />
              <Text style={s.hint}>{t("account.devLogin.hint")}</Text>
              <WhiteButton
                label={t("account.devLogin.submit")}
                busy={
                  status.kind === "working" && status.method === "devPassword"
                }
                disabled={working || !email.trim() || password.length < 8}
                onPress={() =>
                  void run("devPassword", () =>
                    signInWithDevPassword(email.trim(), password),
                  )
                }
              />
            </View>
          ) : null}
          {status.kind === "failed" ? (
            <Animated.View entering={appear}>
              <Notice symbol="exclamationmark.circle" text={status.message} />
            </Animated.View>
          ) : null}
          {working && status.method === "apple" ? (
            <ActivityIndicator
              color={P.quiet}
              accessibilityLabel={t("account.signIn.working")}
            />
          ) : null}
        </Animated.View>
      )}
    </ScrollView>
  );
}

function Notice({ symbol, text }: { symbol: SFSymbol; text: string }) {
  return (
    <View style={s.notice} accessible accessibilityRole="alert">
      <SymbolView
        name={symbol}
        size={18}
        tintColor={accent.main}
        resizeMode="scaleAspectFit"
        style={s.noticeIcon}
      />
      <Text style={s.noticeText}>{text}</Text>
    </View>
  );
}

function WhiteButton({
  label,
  icon,
  busy = false,
  disabled = false,
  onPress,
}: {
  label: string;
  icon?: React.ReactNode;
  busy?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, busy }}
      style={({ pressed }) => [
        s.white,
        disabled && !busy && s.dimmed,
        pressed && s.pressed,
      ]}
    >
      {busy ? (
        <ActivityIndicator color="#000000" />
      ) : (
        <>
          {icon}
          <Text style={s.whiteLabel}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

const s = StyleSheet.create({
  sheet: { backgroundColor: "#000000" },
  content: { paddingHorizontal: 24, paddingTop: 22, gap: 10 },
  header: { flexDirection: "row", alignItems: "center", gap: 12 },
  title: {
    ...sf.heavy,
    flex: 1,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.6,
    color: P.inkOnNight,
  },
  close: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.14)",
  },
  reason: {
    ...sf.semibold,
    fontSize: 17,
    lineHeight: 23,
    color: P.inkOnNight,
  },
  why: {
    ...sf.regular,
    fontSize: 15,
    lineHeight: 21,
    color: P.quiet,
    marginBottom: 12,
  },
  loading: { minHeight: 56, alignItems: "center", justifyContent: "center" },
  group: { gap: 12 },
  apple: { height: 52, width: "100%" },
  white: {
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  whiteLabel: {
    ...sf.semibold,
    fontSize: 17,
    color: "#000000",
    textAlign: "center",
    flexShrink: 1,
  },
  pressed: { opacity: 0.8, transform: [{ scale: 0.985 }] },
  dimmed: { opacity: 0.45 },
  dev: {
    gap: 10,
    marginTop: 6,
    paddingTop: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(255,255,255,0.18)",
  },
  devHeading: {
    ...sf.semibold,
    fontSize: 13,
    color: P.quiet,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  input: {
    ...sf.regular,
    fontSize: 17,
    color: P.inkOnNight,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  hint: { ...sf.regular, fontSize: 13, lineHeight: 18, color: P.quiet },
  notice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    paddingVertical: 6,
  },
  noticeIcon: { width: 18, height: 18, marginTop: 2 },
  noticeText: {
    ...sf.medium,
    flex: 1,
    fontSize: 15,
    lineHeight: 21,
    color: P.inkOnNight,
  },
});
