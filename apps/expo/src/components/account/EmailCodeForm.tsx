/**
 * Two steps, an email and then the six-digit code sent to it. `recover`
 * signs in with the code; `add` puts the email on the signed-in account.
 */
import { useRef, useState } from "react";
import { AccessibilityInfo, StyleSheet, View } from "react-native";
import Animated, { FadeIn, ReduceMotion } from "react-native-reanimated";
import * as Haptics from "expo-haptics";

import type {
  EmailCodeFailure,
  EmailCodeOutcome,
} from "~/utils/email-code-outcome";
import { Text } from "~/components/Themed";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestPalette as P, sf } from "~/styles";
import {
  addEmailWithCode,
  sendAddEmailCode,
  sendSignInCode,
  signInWithCode,
} from "~/utils/email-code";
import { cleanCode } from "~/utils/email-code-outcome";
import {
  controls,
  Field,
  Notice,
  SecondaryButton,
  TextButton,
  WhiteButton,
} from "./controls";

type Stage = { kind: "email" } | { kind: "code"; email: string };
type Status =
  | { kind: "idle" }
  | { kind: "working" }
  | { kind: "said"; message: string; ok: boolean };

const appear = FadeIn.duration(220).reduceMotion(ReduceMotion.System);
const LOOKS_LIKE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function EmailCodeForm({
  purpose,
  leave,
  onDone,
  onSignInAgain,
}: {
  purpose: "add" | "recover";
  /** The way out on the email step, such as "Skip for now". */
  leave?: { label: string; onPress: () => void };
  onDone: () => void;
  /** Adding an email after a long time signed in asks for a fresh sign-in. */
  onSignInAgain?: (retry: () => void) => void;
}) {
  const { t } = useAppTranslation();
  const [stage, setStage] = useState<Stage>({ kind: "email" });
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const submitted = useRef("");
  const working = status.kind === "working";

  const message = (reason: EmailCodeFailure) => {
    switch (reason) {
      case "invalidEmail":
        return t("account.email.invalid");
      case "wrongCode":
        return t("account.email.wrongCode");
      case "tooMany":
        return t("account.email.tooMany");
      case "signInAgain":
        return t("account.email.reauth");
      default:
        return t("account.signIn.failed");
    }
  };

  const say = (text: string, ok: boolean) => {
    void Haptics.notificationAsync(
      ok
        ? Haptics.NotificationFeedbackType.Success
        : Haptics.NotificationFeedbackType.Error,
    );
    AccessibilityInfo.announceForAccessibility(text);
    setStatus({ kind: "said", message: text, ok });
  };

  const attempt = async (
    request: () => Promise<EmailCodeOutcome>,
    retry: () => void,
  ) => {
    setStatus({ kind: "working" });
    const outcome = await request();
    if (outcome.kind === "done") {
      setStatus({ kind: "idle" });
      return true;
    }
    if (outcome.reason === "signInAgain" && onSignInAgain) {
      setStatus({ kind: "idle" });
      onSignInAgain(retry);
      return false;
    }
    say(message(outcome.reason), false);
    return false;
  };

  const send = async (to: string) =>
    attempt(
      () => (purpose === "add" ? sendAddEmailCode(to) : sendSignInCode(to)),
      () => void sendTo(to),
    );

  const sendTo = async (to: string) => {
    if (!(await send(to))) return;
    submitted.current = "";
    setCode("");
    setStage({ kind: "code", email: to });
  };

  const resend = async (to: string) => {
    if (await send(to)) say(t("account.email.resent"), true);
  };

  const check = async (to: string, typed: string) => {
    if (typed.length !== 6 || submitted.current === typed) return;
    submitted.current = typed;
    const ok = await attempt(
      () =>
        purpose === "add"
          ? addEmailWithCode(to, typed)
          : signInWithCode(to, typed),
      () => void check(to, typed),
    );
    if (!ok) return;
    if (purpose === "add") say(t("account.email.added"), true);
    onDone();
  };

  if (stage.kind === "email") {
    const trimmed = email.trim();
    const valid = LOOKS_LIKE_EMAIL.test(trimmed);
    return (
      <Animated.View entering={appear} style={s.group}>
        <Text style={controls.label}>{t("account.email.label")}</Text>
        <Field
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          accessibilityLabel={t("account.email.label")}
          autoCapitalize="none"
          autoComplete="email"
          autoCorrect={false}
          keyboardType="email-address"
          textContentType="emailAddress"
          returnKeyType="send"
          editable={!working}
          autoFocus
          onSubmitEditing={() => valid && void sendTo(trimmed)}
        />
        {purpose === "add" ? (
          <Text style={controls.hint}>{t("account.email.private")}</Text>
        ) : null}
        <WhiteButton
          label={t("account.email.send")}
          busy={working}
          disabled={working || !valid}
          onPress={() => void sendTo(trimmed)}
        />
        {leave ? (
          <SecondaryButton
            label={leave.label}
            disabled={working}
            onPress={leave.onPress}
          />
        ) : null}
        <Said status={status} />
      </Animated.View>
    );
  }

  const to = stage.email;
  return (
    <Animated.View entering={appear} style={s.group}>
      <Text style={s.sent}>
        {purpose === "add"
          ? t("account.email.codeSent", { email: to })
          : t("account.email.codeSentRecover", { email: to })}
      </Text>
      <Text style={controls.label}>{t("account.email.codeLabel")}</Text>
      <Field
        value={code}
        onChangeText={(typed) => {
          const cleaned = cleanCode(typed);
          setCode(cleaned);
          void check(to, cleaned);
        }}
        placeholder="123456"
        accessibilityLabel={t("account.email.codeLabel")}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        editable={!working}
        autoFocus
        style={s.code}
      />
      <Said status={status} />
      <WhiteButton
        label={
          purpose === "add"
            ? t("account.email.confirm")
            : t("account.email.signIn")
        }
        busy={working}
        disabled={working || code.length !== 6}
        onPress={() => {
          submitted.current = "";
          void check(to, code);
        }}
      />
      <Text style={controls.hint}>
        {purpose === "add"
          ? t("account.email.noCode")
          : t("account.email.noCodeRecover")}
      </Text>
      <View style={s.row}>
        <TextButton
          label={t("account.email.resend")}
          disabled={working}
          onPress={() => void resend(to)}
        />
        <TextButton
          label={t("account.email.otherEmail")}
          disabled={working}
          onPress={() => {
            setStatus({ kind: "idle" });
            setStage({ kind: "email" });
          }}
        />
      </View>
    </Animated.View>
  );
}

function Said({ status }: { status: Status }) {
  if (status.kind !== "said") return null;
  return (
    <Animated.View entering={appear}>
      <Notice
        symbol={status.ok ? "checkmark.circle" : "exclamationmark.circle"}
        text={status.message}
      />
    </Animated.View>
  );
}

const s = StyleSheet.create({
  group: { gap: 12 },
  sent: { ...sf.regular, fontSize: 15, lineHeight: 21, color: P.inkOnNight },
  code: { fontSize: 24, letterSpacing: 6 },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 4,
  },
});
