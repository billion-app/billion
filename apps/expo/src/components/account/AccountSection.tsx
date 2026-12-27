import { useState } from "react";
import { AccessibilityInfo, Alert, StyleSheet, View } from "react-native";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import { Kicker, SettingsRow } from "~/components/ui";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { resetSignals } from "~/hooks/useFeedSignals";
import { forgetMyArguments } from "~/hooks/useMyArguments";
import { DigestSpace } from "~/styles";
import { queryClient, trpc } from "~/utils/api";
import { authClient } from "~/utils/auth";
import { passkeysAvailable } from "~/utils/passkey";
import { recoveryEmail, shownEmail } from "~/utils/sign-in-methods";
import { useRequireSignIn, useSignInAgain } from "./SignInRequest";

export function AccountSection() {
  const { t } = useAppTranslation();
  const router = useRouter();
  const { data: session } = authClient.useSession();
  const requireSignIn = useRequireSignIn();
  const signInAgain = useSignInAgain();
  const [busy, setBusy] = useState(false);
  const methods = useQuery({
    ...trpc.auth.methods.queryOptions(),
    enabled: Boolean(session),
  });
  const passkeysOffered =
    passkeysAvailable() && (methods.data ?? []).includes("passkey");
  const emailOffered = (methods.data ?? []).includes("email");
  const email = shownEmail(session?.user.email);
  const recovery = recoveryEmail(session?.user);

  const signOut = async () => {
    if (busy) return;
    setBusy(true);
    const { error } = await authClient.signOut();
    setBusy(false);
    if (error) return Alert.alert(t("account.signOut.failed"));
    void forgetMyArguments();
    void queryClient.invalidateQueries();
  };

  const deleteAccount = async () => {
    if (busy) return;
    setBusy(true);
    const { error } = await authClient.deleteUser();
    setBusy(false);
    if (error?.code === "SESSION_EXPIRED") {
      signInAgain(t("account.delete.reauth"), () => void deleteAccount());
      return;
    }
    if (error) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return Alert.alert(t("account.delete.failed"));
    }
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    void forgetMyArguments();
    void resetSignals();
    void queryClient.invalidateQueries();
    AccessibilityInfo.announceForAccessibility(t("account.delete.done"));
    Alert.alert(t("account.delete.done"));
  };

  const confirmDelete = () => {
    Alert.alert(t("account.delete.title"), t("account.delete.body"), [
      { text: t("account.delete.cancel"), style: "cancel" },
      {
        text: t("account.delete.confirm"),
        style: "destructive",
        onPress: () => void deleteAccount(),
      },
    ]);
  };

  return (
    <View style={s.section}>
      <Kicker style={s.kicker}>{t("account.settings.section")}</Kicker>
      {session ? (
        <>
          <SettingsRow
            icon="user"
            label={t("karma.settings.title")}
            sub={t("karma.settings.rowSub")}
            onPress={() => router.push("/settings/public-profile")}
          />
          {passkeysOffered ? (
            <SettingsRow
              icon="shield"
              label={t("account.passkeys.title")}
              sub={t("account.passkeys.rowSub")}
              onPress={() => router.push("/settings/passkeys")}
            />
          ) : null}
          {emailOffered ? (
            <SettingsRow
              icon="mail"
              label={t("account.recoveryEmail.title")}
              sub={recovery ?? t("account.recoveryEmail.notAdded")}
              onPress={() => router.push("/settings/recovery-email")}
            />
          ) : null}
          <SettingsRow
            icon="lock"
            label={t("account.settings.signOut")}
            sub={email ?? session.user.name}
            onPress={() => void signOut()}
          />
          <SettingsRow
            icon="trash"
            label={t("account.settings.delete")}
            sub={t("account.settings.deleteSub")}
            danger
            last
            onPress={confirmDelete}
          />
        </>
      ) : (
        <SettingsRow
          icon="user"
          label={t("account.settings.signIn")}
          sub={t("account.settings.signInSub")}
          last
          onPress={() =>
            requireSignIn(t("account.settings.signInReason"), () => undefined)
          }
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  section: { paddingHorizontal: DigestSpace.screenPadX },
  kicker: { paddingLeft: 4, marginTop: 28, marginBottom: 4 },
});
