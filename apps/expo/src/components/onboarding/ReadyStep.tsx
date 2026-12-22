/**
 * The finish: the town built from the reader's picks, and the optional
 * email list.
 */
import { useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";

import type { Sector } from "~/utils/onboarding-store";
import { posthog } from "~/config/posthog";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestPalette as P, sf } from "~/styles";
import { getBaseUrl } from "~/utils/base-url";
import { Town } from "./art/Town";
import { step } from "./type";

export function ReadyStep({
  picks,
  debatesNext,
}: {
  picks: readonly { id: Sector; label: string }[];
  debatesNext: boolean;
}) {
  const { t, formatList } = useAppTranslation();
  const { width, height } = useWindowDimensions();
  return (
    <ScrollView
      contentContainerStyle={[step.page, s.page]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <View style={s.finish}>
        <View style={s.town}>
          <Town
            width={Math.min(width, height * 0.42)}
            picks={picks.map((pick) => pick.id)}
          />
        </View>
        <Text style={step.headline} accessibilityRole="header">
          {t(
            debatesNext ? "onboarding.readyNewsTitle" : "onboarding.readyTitle",
          )}
        </Text>
        <Text style={step.dek}>
          {t("onboarding.readyDek", {
            list: formatList(picks.map((pick) => pick.label)),
          })}
        </Text>
      </View>
      <MailingList />
    </ScrollView>
  );
}

function MailingList() {
  const { language, t } = useAppTranslation();
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<
    "idle" | "loading" | "success" | "already" | "error"
  >("idle");
  const [error, setError] = useState("");

  const subscribe = async () => {
    if (status === "loading") return;
    const address = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      setStatus("error");
      setError(t("onboarding.invalidEmail"));
      return;
    }

    setStatus("loading");
    setError("");
    posthog.capture("mailing_list_form_submitted", {
      form_location: "onboarding",
    });

    try {
      const response = await fetch(`${getBaseUrl()}/api/waitlist`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: address }),
      });
      const data = (await response.json().catch(() => null)) as {
        result?: "joined" | "already_joined";
        error?: string;
      } | null;
      if (!response.ok || !data?.result) {
        // The waitlist API answers in English; other languages get our copy.
        const message =
          language === "en" && data?.error
            ? data.error
            : t("onboarding.genericError");
        setStatus("error");
        setError(message);
        posthog.capture("mailing_list_signup_error", {
          form_location: "onboarding",
          error: data?.error ?? "unknown",
        });
        return;
      }

      const alreadyJoined = data.result === "already_joined";
      setStatus(alreadyJoined ? "already" : "success");
      setEmail("");
      posthog.capture(
        alreadyJoined ? "mailing_list_already_joined" : "mailing_list_joined",
        { form_location: "onboarding" },
      );
    } catch {
      setStatus("error");
      setError(t("onboarding.genericError"));
      posthog.capture("mailing_list_signup_error", {
        form_location: "onboarding",
        error: "network_error",
      });
    }
  };

  const done = status === "success" || status === "already";
  return (
    <View style={s.mail}>
      <Text style={s.mailTitle} accessibilityRole="header">
        {t("onboarding.mailingTitle")}
      </Text>
      <Text style={s.mailDek}>{t("onboarding.mailingList")}</Text>
      {done ? (
        <Text style={s.success} accessibilityLiveRegion="polite">
          {status === "already"
            ? t("onboarding.alreadyOnList")
            : t("onboarding.onList")}
        </Text>
      ) : (
        <View style={s.row}>
          <TextInput
            selectionColor={P.spark}
            value={email}
            onChangeText={(value) => {
              setEmail(value);
              if (status === "error") setStatus("idle");
            }}
            onSubmitEditing={() => void subscribe()}
            editable={status !== "loading"}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="done"
            placeholder={t("onboarding.emailPlaceholder")}
            placeholderTextColor={P.quiet}
            accessibilityLabel={t("onboarding.emailA11y")}
            style={s.input}
          />
          <TouchableOpacity
            onPress={() => void subscribe()}
            disabled={status === "loading"}
            accessibilityRole="button"
            accessibilityState={{ busy: status === "loading" }}
            style={s.join}
          >
            <Text style={s.joinText}>
              {status === "loading"
                ? t("onboarding.submitting")
                : t("onboarding.subscribe")}
            </Text>
          </TouchableOpacity>
        </View>
      )}
      {status === "error" ? (
        <Text style={s.error} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  page: { gap: 32 },
  finish: { flexGrow: 1, justifyContent: "center" },
  town: { alignItems: "center", marginHorizontal: -24, marginBottom: 16 },
  mail: {
    paddingTop: 20,
    gap: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(255,255,255,0.16)",
  },
  mailTitle: { ...sf.bold, fontSize: 17, color: P.inkOnNight },
  mailDek: { ...sf.regular, fontSize: 15, lineHeight: 21, color: "#AEAEB2" },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 8 },
  input: {
    ...sf.regular,
    flexGrow: 1,
    flexBasis: 180,
    minHeight: 48,
    fontSize: 17,
    color: P.inkOnNight,
    borderBottomWidth: 1.5,
    borderBottomColor: "rgba(255,255,255,0.32)",
  },
  join: { minHeight: 48, justifyContent: "center" },
  joinText: { ...sf.bold, fontSize: 17, color: P.spark },
  success: { ...sf.bold, marginTop: 8, fontSize: 16, color: P.spark },
  error: { ...sf.regular, fontSize: 14, color: "#FF9F99" },
});
