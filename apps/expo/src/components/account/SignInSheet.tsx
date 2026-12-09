/**
 * The sign-in sheet: why we're asking, then only the methods this server
 * accepts (`auth.methods`), passkeys first. A new person can make an account
 * with just a name and a passkey. Cancelling any system sheet is not an error.
 */
import type { SFSymbol } from "expo-symbols";
import { useEffect, useRef, useState } from "react";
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
import * as AppleAuthentication from "expo-apple-authentication";
import * as Haptics from "expo-haptics";
import { useNetworkState } from "expo-network";
import { useNavigation, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { FontAwesome6 } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";

import { SIGN_UP_NAME_MAX, signUpName } from "@acme/validators";

import type { AppTranslation } from "~/hooks/useAppTranslation";
import type { SignInOutcome } from "~/utils/sign-in";
import type { SignInMethod } from "~/utils/sign-in-methods";
import { D } from "~/components/debate/kit";
import { useFitSheetStyle } from "~/components/debate/sheet-fit";
import { Text } from "~/components/Themed";
import { Icon } from "~/components/ui/Icon";
import { accent } from "~/design/accent";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestPalette as P, sf } from "~/styles";
import { trpc } from "~/utils/api";
import { authClient } from "~/utils/auth";
import { passkeysAvailable } from "~/utils/passkey";
import {
  continueWithPasskey,
  createAccountWithPasskey,
  signInWithApple,
  signInWithDevPassword,
  signInWithDiscord,
} from "~/utils/sign-in";
import { offeredMethods } from "~/utils/sign-in-methods";
import { useOpenSignInRequest } from "./SignInRequest";

type Method = SignInMethod | "create";
type Failure = Extract<SignInOutcome, { kind: "failed" }>["reason"];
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

function failureMessage(t: AppTranslation["t"], reason: Failure) {
  switch (reason) {
    case "wrongPassword":
      return t("account.devLogin.wrongPassword");
    case "unsupported":
      return t("account.passkey.unsupported");
    case "noPasskey":
      return t("account.passkey.noPasskey");
    case "tooMany":
      return t("account.passkey.tooMany");
    default:
      return t("account.signIn.failed");
  }
}

export function SignInSheet() {
  const { t } = useAppTranslation();
  const router = useRouter();
  const navigation = useNavigation();
  const fit = useFitSheetStyle();
  const { reason, markSignedIn } = useOpenSignInRequest();
  const network = useNetworkState();
  const offline =
    network.isConnected === false || network.isInternetReachable === false;
  const methods = useQuery(trpc.auth.methods.queryOptions());
  const appleAvailable = useAppleAvailable();
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const offered = offeredMethods(methods.data ?? [], {
    apple: appleAvailable,
    passkey: passkeysAvailable(),
  });
  const passkeyOffered = offered.includes("passkey");
  const working = status.kind === "working";
  const nameValid = signUpName.safeParse(name).success;

  const finish = async () => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const session = await authClient.getSession();
    const signedInName = session.data?.user.name;
    if (signedInName) {
      AccessibilityInfo.announceForAccessibility(
        t("account.signIn.signedIn", { name: signedInName }),
      );
    }
    markSignedIn();
    // The quiet passkey can land after another method already closed the sheet.
    if (navigation.isFocused()) router.back();
  };

  const run = async (method: Method, attempt: () => Promise<SignInOutcome>) => {
    if (status.kind === "working") return;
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
      const message = failureMessage(t, outcome.reason);
      AccessibilityInfo.announceForAccessibility(message);
      return setStatus({ kind: "failed", message });
    }
    await finish();
  };

  // A returning person with a passkey on this device gets iOS's sheet right
  // away, so signing in is one Face ID glance. Without one, iOS shows
  // nothing, and anything else that goes wrong stays quiet too: the buttons
  // are still there.
  const askedQuietly = useRef(false);
  useEffect(() => {
    if (askedQuietly.current || offline || !passkeyOffered) return;
    askedQuietly.current = true;
    void continueWithPasskey({ quiet: true })
      .then((outcome) => (outcome.kind === "signedIn" ? finish() : undefined))
      .catch(() => undefined);
  });

  const createAccount = () => {
    if (!nameValid) return;
    void run("create", () => createAccountWithPasskey(name.trim()));
  };

  const busy = (method: Method) =>
    status.kind === "working" && status.method === method;

  return (
    <ScrollView
      style={[s.sheet, fit]}
      contentContainerStyle={s.content}
      keyboardShouldPersistTaps="handled"
      accessibilityViewIsModal
    >
      <View style={s.header}>
        <Text style={s.title} accessibilityRole="header">
          {creating ? t("account.create.title") : t("account.signIn.title")}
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
      ) : creating ? (
        <Animated.View entering={appear} style={s.group}>
          <Text style={s.label}>{t("account.create.nameLabel")}</Text>
          <TextInput
            style={s.input}
            value={name}
            onChangeText={setName}
            placeholder="Priya Sharma"
            placeholderTextColor={P.quiet}
            accessibilityLabel={t("account.create.nameLabel")}
            accessibilityHint={t("account.create.nameHint")}
            autoComplete="name"
            textContentType="name"
            autoCapitalize="words"
            autoCorrect={false}
            maxLength={SIGN_UP_NAME_MAX}
            returnKeyType="next"
            editable={!working}
            autoFocus
            onSubmitEditing={createAccount}
          />
          <Text style={s.hint}>{t("account.create.nameHint")}</Text>
          <Text style={s.hint}>{t("account.create.passkeyNote")}</Text>
          <WhiteButton
            label={t("account.create.submit")}
            icon={<PasskeyGlyph />}
            busy={busy("create")}
            disabled={working || !nameValid}
            onPress={createAccount}
          />
          <SecondaryButton
            label={t("account.create.back")}
            disabled={working}
            onPress={() => {
              setCreating(false);
              setStatus({ kind: "idle" });
            }}
          />
          <FailedNotice status={status} />
        </Animated.View>
      ) : (
        <Animated.View entering={appear} style={s.group}>
          {passkeyOffered ? (
            <>
              <WhiteButton
                label={t("account.signIn.passkey")}
                icon={<PasskeyGlyph />}
                busy={busy("passkey")}
                disabled={working}
                onPress={() => void run("passkey", () => continueWithPasskey())}
              />
              <Text style={s.hint}>{t("account.signIn.passkeyExplain")}</Text>
              <SecondaryButton
                label={t("account.signIn.create")}
                disabled={working}
                onPress={() => {
                  setCreating(true);
                  setStatus({ kind: "idle" });
                }}
              />
              {offered.includes("apple") || offered.includes("discord") ? (
                <Text style={s.or}>{t("account.signIn.or")}</Text>
              ) : null}
            </>
          ) : null}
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
              busy={busy("discord")}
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
                busy={busy("devPassword")}
                disabled={working || !email.trim() || password.length < 8}
                onPress={() =>
                  void run("devPassword", () =>
                    signInWithDevPassword(email.trim(), password),
                  )
                }
              />
            </View>
          ) : null}
          <FailedNotice status={status} />
          {busy("apple") ? (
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

function PasskeyGlyph() {
  return (
    <SymbolView
      name="person.badge.key.fill"
      size={20}
      tintColor="#000000"
      resizeMode="scaleAspectFit"
      style={s.glyph}
    />
  );
}

function FailedNotice({ status }: { status: Status }) {
  if (status.kind !== "failed") return null;
  return (
    <Animated.View entering={appear}>
      <Notice symbol="exclamationmark.circle" text={status.message} />
    </Animated.View>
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

function SecondaryButton({
  label,
  disabled = false,
  onPress,
}: {
  label: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        s.secondary,
        disabled && s.dimmed,
        pressed && s.pressed,
      ]}
    >
      <Text style={s.secondaryLabel}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  // A raised surface, so the sheet reads as a layer over the black page.
  sheet: { backgroundColor: D.card },
  content: {
    paddingHorizontal: 24,
    paddingTop: 22,
    paddingBottom: 24,
    gap: 10,
  },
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
  glyph: { width: 22, height: 22 },
  secondary: {
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: "#3A3A3C",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  secondaryLabel: {
    ...sf.semibold,
    fontSize: 17,
    color: P.inkOnNight,
    textAlign: "center",
  },
  or: {
    ...sf.semibold,
    fontSize: 13,
    color: P.quiet,
    textAlign: "center",
    textTransform: "uppercase",
    letterSpacing: 0.4,
    marginTop: 6,
  },
  label: {
    ...sf.semibold,
    fontSize: 15,
    color: P.inkOnNight,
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
