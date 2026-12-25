/**
 * The sign-in sheet: why we're asking, then only the methods this server
 * accepts (`auth.methods`), passkeys first. A new person can make an account
 * with just a name and a passkey, then add an email for recovery. Someone
 * who lost their passkey signs in with a code sent to that email and adds a
 * new passkey. Cancelling any system sheet is not an error.
 */
import { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import Animated, { FadeIn, ReduceMotion } from "react-native-reanimated";
import * as AppleAuthentication from "expo-apple-authentication";
import * as Haptics from "expo-haptics";
import { useNetworkState } from "expo-network";
import { useNavigation, useRouter } from "expo-router";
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
import { addPasskey, passkeysAvailable } from "~/utils/passkey";
import {
  continueWithPasskey,
  createAccountWithPasskey,
  signInWithApple,
  signInWithDevPassword,
} from "~/utils/sign-in";
import { offeredMethods } from "~/utils/sign-in-methods";
import { AgreeLine } from "./AgreeLine";
import {
  controls,
  Field,
  Notice,
  PasskeyGlyph,
  SecondaryButton,
  TextButton,
  WhiteButton,
} from "./controls";
import { EmailCodeForm } from "./EmailCodeForm";
import { SignInHero } from "./SignInHero";
import { useOpenSignInRequest } from "./SignInRequest";

type Method = SignInMethod | "create" | "newPasskey";
/** Where the sheet is. Signing in ends it, except after a sign-up or a recovery. */
type Step = "choose" | "create" | "addEmail" | "recover" | "newPasskey";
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
  const { data: session } = authClient.useSession();
  const network = useNetworkState();
  const offline =
    network.isConnected === false || network.isInternetReachable === false;
  const methods = useQuery(trpc.auth.methods.queryOptions());
  const appleAvailable = useAppleAvailable();
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [step, setStep] = useState<Step>("choose");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const offered = offeredMethods(methods.data ?? [], {
    apple: appleAvailable,
    passkey: passkeysAvailable(),
  });
  const passkeyOffered = offered.includes("passkey");
  const emailOffered = offered.includes("email");
  const working = status.kind === "working";
  const nameValid = signUpName.safeParse(name).success;

  const go = (next: Step) => {
    setStatus({ kind: "idle" });
    setStep(next);
  };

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

  const run = async (
    method: Method,
    attempt: () => Promise<SignInOutcome>,
    then: () => Promise<void> | void = finish,
  ) => {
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
      const message =
        method === "newPasskey"
          ? t("account.newPasskey.failed")
          : failureMessage(t, outcome.reason);
      AccessibilityInfo.announceForAccessibility(message);
      return setStatus({ kind: "failed", message });
    }
    await then();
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

  // The account exists now, so whatever they were doing goes ahead even if
  // they close the sheet instead of adding an email.
  const createAccount = () => {
    if (!nameValid) return;
    void run(
      "create",
      () => createAccountWithPasskey(name.trim()),
      () => {
        markSignedIn();
        if (emailOffered) go("addEmail");
        else void finish();
      },
    );
  };

  const recovered = () => {
    markSignedIn();
    if (passkeysAvailable()) go("newPasskey");
    else void finish();
  };

  const addNewPasskey = async (): Promise<SignInOutcome> => {
    const session = await authClient.getSession();
    const outcome = await addPasskey(session.data?.user.name ?? "");
    return outcome.kind === "done" ? { kind: "signedIn" } : outcome;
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
        {step === "choose" ? (
          <View style={s.spacer} />
        ) : (
          <Text style={s.title} accessibilityRole="header">
            {t(TITLES[step])}
          </Text>
        )}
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
      {/* The first step is the mark and one line: why we're asking. */}
      {step === "choose" ? (
        <View style={s.hero}>
          {/* Signing in again, to change an account, isn't joining a debate. */}
          {session?.user ? null : <SignInHero />}
          <Text style={s.headline} accessibilityRole="header">
            {reason ?? t(TITLES.choose)}
          </Text>
        </View>
      ) : step === "create" && reason ? (
        <Text style={s.reason}>{reason}</Text>
      ) : null}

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
      ) : step === "addEmail" ? (
        <Animated.View entering={appear} style={s.group}>
          <Text style={s.badge}>{t("account.email.recommended")}</Text>
          <Text style={s.why}>{t("account.email.addWhy")}</Text>
          <EmailCodeForm
            purpose="add"
            leave={{
              label: t("account.email.skip"),
              onPress: () => void finish(),
            }}
            onDone={() => void finish()}
          />
          <Text style={controls.hint}>{t("account.email.later")}</Text>
        </Animated.View>
      ) : step === "recover" ? (
        <Animated.View entering={appear} style={s.group}>
          <Text style={s.why}>{t("account.email.recoverWhy")}</Text>
          <EmailCodeForm
            purpose="recover"
            leave={{
              label: t("account.create.back"),
              onPress: () => go("choose"),
            }}
            onDone={recovered}
          />
          <AgreeLine />
        </Animated.View>
      ) : step === "newPasskey" ? (
        <Animated.View entering={appear} style={s.group}>
          <Text style={s.why}>{t("account.newPasskey.why")}</Text>
          <WhiteButton
            label={t("account.newPasskey.add")}
            icon={<PasskeyGlyph />}
            busy={busy("newPasskey")}
            disabled={working}
            onPress={() => void run("newPasskey", addNewPasskey)}
          />
          <SecondaryButton
            label={t("account.newPasskey.later")}
            disabled={working}
            onPress={() => void finish()}
          />
          <FailedNotice status={status} />
        </Animated.View>
      ) : step === "create" ? (
        <Animated.View entering={appear} style={s.group}>
          <Text style={controls.label}>{t("account.create.nameLabel")}</Text>
          <Field
            value={name}
            onChangeText={setName}
            placeholder="Priya Sharma"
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
          <Text style={controls.hint}>{t("account.create.nameHint")}</Text>
          <Text style={controls.hint}>{t("account.create.passkeyNote")}</Text>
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
            onPress={() => go("choose")}
          />
          <FailedNotice status={status} />
          <AgreeLine />
        </Animated.View>
      ) : (
        <Animated.View entering={appear} style={s.group}>
          {passkeyOffered ? (
            <WhiteButton
              label={t("account.signIn.passkey")}
              icon={<PasskeyGlyph />}
              besideApple={offered.includes("apple")}
              busy={busy("passkey")}
              disabled={working}
              onPress={() => void run("passkey", () => continueWithPasskey())}
            />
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
          {passkeyOffered ? (
            <>
              <Text style={[controls.hint, s.centred]}>
                {t("account.signIn.passkeyExplain")}
              </Text>
              <SecondaryButton
                label={t("account.signIn.create")}
                disabled={working}
                onPress={() => go("create")}
              />
            </>
          ) : null}
          {emailOffered ? (
            <TextButton
              label={
                passkeyOffered
                  ? t("account.signIn.useEmail")
                  : t("account.signIn.withEmail")
              }
              disabled={working}
              onPress={() => go("recover")}
            />
          ) : null}
          {offered.includes("devPassword") ? (
            <View style={s.dev}>
              <Text style={s.devHeading}>{t("account.devLogin.heading")}</Text>
              <Field
                value={email}
                onChangeText={setEmail}
                placeholder={t("account.devLogin.email")}
                accessibilityLabel={t("account.devLogin.email")}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                textContentType="emailAddress"
                editable={!working}
              />
              <Field
                value={password}
                onChangeText={setPassword}
                placeholder={t("account.devLogin.password")}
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
              <Text style={controls.hint}>{t("account.devLogin.hint")}</Text>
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
          {busy("apple") ? (
            <ActivityIndicator
              color={P.quiet}
              accessibilityLabel={t("account.signIn.working")}
            />
          ) : null}
          <FailedNotice status={status} />
          <AgreeLine />
        </Animated.View>
      )}
    </ScrollView>
  );
}

const TITLES = {
  choose: "account.signIn.title",
  create: "account.create.title",
  addEmail: "account.email.addTitle",
  recover: "account.email.recoverTitle",
  newPasskey: "account.newPasskey.title",
} as const satisfies Record<Step, string>;

function FailedNotice({ status }: { status: Status }) {
  if (status.kind !== "failed") return null;
  return (
    <Animated.View entering={appear}>
      <Notice symbol="exclamationmark.circle" text={status.message} />
    </Animated.View>
  );
}

const s = StyleSheet.create({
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
  spacer: { flex: 1 },
  hero: { paddingBottom: 20 },
  headline: {
    ...sf.heavy,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.4,
    color: P.inkOnNight,
    textAlign: "center",
    paddingHorizontal: 8,
  },
  centred: { textAlign: "center" },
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
  badge: {
    ...sf.semibold,
    fontSize: 13,
    color: accent.main,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  apple: { height: 52, width: "100%" },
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
});
