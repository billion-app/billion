/**
 * Joining: an email, the code sent to it, then the name others will see. There
 * is no password. A reader who already has a name is done after the code.
 */
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useMutation } from "@tanstack/react-query";

import type { DebateMascot } from "@acme/validators/debate";
import { DEBATE_MASCOTS, DEBATE_NAME_MAX } from "@acme/validators/debate";

import type { AppStringKey } from "~/i18n/app-strings";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { debateErrorKey, refreshDebate } from "~/hooks/useDebate";
import { sf } from "~/styles";
import { queryClient, trpc, trpcClient } from "~/utils/api";
import { authClient } from "~/utils/auth";
import { MascotPicker } from "./MascotPicker";
import { D, Field, Glyph, Sheet, SolidButton, TextButton } from "./parts";

export function JoinSheet({ onClose }: { onClose: (joined: boolean) => void }) {
  const { t } = useAppTranslation();
  const session = authClient.useSession();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [name, setName] = useState("");
  const [agreed, setAgreed] = useState(false);
  // Starts on one at random, so joining never needs a choice.
  const [mascot, setMascot] = useState<DebateMascot>(
    () =>
      DEBATE_MASCOTS[Math.floor(Math.random() * DEBATE_MASCOTS.length)] ??
      "drop",
  );
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<AppStringKey | null>(null);

  const step = session.data?.user ? "name" : sent ? "code" : "email";
  const address = email.trim().toLowerCase();

  const run = async (work: () => Promise<void>, failure: AppStringKey) => {
    setBusy(true);
    setProblem(null);
    try {
      await work();
    } catch {
      setProblem(failure);
    } finally {
      setBusy(false);
    }
  };

  const sendCode = () =>
    run(async () => {
      const { error } = await authClient.emailOtp.sendVerificationOtp({
        email: address,
        type: "sign-in",
      });
      if (error) throw new Error(error.message);
      setCode("");
      setSent(true);
    }, "debate.join.emailFailed");

  const verify = () =>
    run(async () => {
      const { error } = await authClient.signIn.emailOtp({
        email: address,
        otp: code,
      });
      if (error) throw new Error(error.message);
      await queryClient.invalidateQueries(trpc.auth.pathFilter());
      await refreshDebate();
      const me = await trpcClient.debate.me.query();
      if (me.name) onClose(true);
    }, "debate.join.codeFailed");

  const profile = useMutation(
    trpc.debate.saveProfile.mutationOptions({
      onSuccess: async () => {
        await refreshDebate();
        onClose(true);
      },
    }),
  );

  const failure = profile.error ? debateErrorKey(profile.error) : problem;

  return (
    <Sheet title="" onClose={() => onClose(false)}>
      <View style={s.page}>
        <Text style={s.title} accessibilityRole="header">
          {t(
            step === "email"
              ? "debate.join.title"
              : step === "code"
                ? "debate.join.codeTitle"
                : "debate.join.nameTitle",
          )}
        </Text>

        {step === "email" ? (
          <>
            <Text style={s.body}>{t("debate.join.body")}</Text>
            <Field
              key="email"
              autoFocus
              value={email}
              onChangeText={setEmail}
              onSubmitEditing={() => void sendCode()}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              keyboardType="email-address"
              placeholder={t("debate.join.email")}
              style={s.field}
              accessibilityLabel={t("debate.join.email")}
              testID="debate-email"
              // Keeps the address out of touch analytics.
              {...{ "ph-no-capture": true }}
            />
            <SolidButton
              label={t("debate.join.send")}
              disabled={busy || !/^\S+@\S+\.\S+$/.test(address)}
              onPress={() => void sendCode()}
              testID="debate-send-code"
            />
          </>
        ) : null}

        {step === "code" ? (
          <>
            <Text style={s.body}>
              {t("debate.join.codeBody", { email: address })}
            </Text>
            <Field
              key="code"
              autoFocus
              value={code}
              onChangeText={(value) => setCode(value.replace(/\D/g, ""))}
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder={t("debate.join.code")}
              style={[s.field, code ? s.code : null]}
              accessibilityLabel={t("debate.join.code")}
              testID="debate-code"
              {...{ "ph-no-capture": true }}
            />
            <SolidButton
              label={t("debate.join.verify")}
              disabled={busy || code.length !== 6}
              onPress={() => void verify()}
              testID="debate-verify"
            />
            <TextButton
              label={t("debate.join.back")}
              color={D.soft}
              style={{ textAlign: "center" }}
              onPress={() => {
                setSent(false);
                setProblem(null);
              }}
            />
          </>
        ) : null}

        {step === "name" ? (
          <>
            <Field
              key="name"
              autoFocus
              value={name}
              onChangeText={setName}
              maxLength={DEBATE_NAME_MAX}
              autoCorrect={false}
              placeholder={t("debate.join.name")}
              style={s.field}
              accessibilityLabel={t("debate.join.name")}
              testID="debate-name"
            />
            <Text style={s.body}>{t("debate.join.seen")}</Text>
            <MascotPicker row value={mascot} onChange={setMascot} />
            <Pressable
              style={s.agree}
              onPress={() => setAgreed((value) => !value)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: agreed }}
              testID="debate-agree"
            >
              <Glyph
                name={agreed ? "boxOn" : "box"}
                size={24}
                color={agreed ? D.text : D.soft}
              />
              <Text style={s.agreeText}>{t("debate.join.agree")}</Text>
            </Pressable>
            <SolidButton
              label={t("debate.join.finish")}
              disabled={!agreed || !name.trim() || profile.isPending}
              onPress={() =>
                profile.mutate({ name, mascot, acceptRules: true })
              }
              testID="debate-finish"
            />
          </>
        ) : null}

        {failure ? (
          <Text style={s.error} accessibilityRole="alert">
            {t(failure)}
          </Text>
        ) : null}
      </View>
    </Sheet>
  );
}

const s = StyleSheet.create({
  page: { paddingHorizontal: 24, paddingTop: 20, gap: 14 },
  title: {
    ...sf.bold,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.4,
    color: D.text,
  },
  body: { ...sf.medium, fontSize: 15, lineHeight: 21, color: D.soft },
  field: {
    ...sf.medium,
    // Both stated outright: iOS reuses native fields, so the code box's wide,
    // centred digits would otherwise carry over to the next field.
    textAlign: "left",
    // Not zero, which the reused field ignores.
    letterSpacing: 0.1,
    fontSize: 16,
    color: D.text,
    backgroundColor: D.field,
    borderRadius: 12,
    paddingHorizontal: 16,
    minHeight: 50,
  },
  code: {
    ...sf.semibold,
    fontSize: 26,
    letterSpacing: 10,
    textAlign: "center",
  },
  agree: { flexDirection: "row", alignItems: "center", gap: 12 },
  agreeText: {
    ...sf.medium,
    flex: 1,
    fontSize: 15,
    lineHeight: 20,
    color: D.text,
  },
  error: { ...sf.semibold, fontSize: 15, color: D.error },
});
