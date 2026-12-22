/**
 * The account's recovery email: add one, or change it. A verified email lets
 * someone who lost their passkey sign in with a code and add a new one.
 */
import { useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { WhiteButton } from "~/components/account/controls";
import { EmailCodeForm } from "~/components/account/EmailCodeForm";
import { useSignInAgain } from "~/components/account/SignInRequest";
import { D } from "~/components/debate/kit";
import { NavBar } from "~/components/debate/ui";
import { Text } from "~/components/Themed";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestPalette as P, sf } from "~/styles";
import { authClient } from "~/utils/auth";
import { shownEmail } from "~/utils/sign-in-methods";

export default function RecoveryEmailScreen() {
  const { t } = useAppTranslation();
  const insets = useSafeAreaInsets();
  const signInAgain = useSignInAgain();
  const { data: session } = authClient.useSession();
  const email = shownEmail(session?.user.email);
  const [editing, setEditing] = useState(false);
  /** Remounts the form after a change, so it starts again at the email step. */
  const [round, setRound] = useState(0);

  const form = (
    <EmailCodeForm
      key={round}
      purpose="add"
      leave={
        email
          ? {
              label: t("account.delete.cancel"),
              onPress: () => setEditing(false),
            }
          : undefined
      }
      onDone={() => {
        setEditing(false);
        setRound((n) => n + 1);
      }}
      onSignInAgain={(retry) => signInAgain(t("account.email.reauth"), retry)}
    />
  );

  return (
    <View style={s.screen}>
      <NavBar title={t("account.recoveryEmail.title")} />
      <ScrollView
        contentContainerStyle={[
          s.content,
          { paddingBottom: insets.bottom + 40 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={s.intro}>{t("account.email.addWhy")}</Text>
        <Text style={s.intro}>{t("account.email.private")}</Text>
        {email && !editing ? (
          <View style={s.group}>
            <View style={s.current}>
              <Text style={s.kicker}>{t("account.recoveryEmail.current")}</Text>
              <Text style={s.email} selectable>
                {email}
              </Text>
            </View>
            <WhiteButton
              label={t("account.recoveryEmail.change")}
              onPress={() => setEditing(true)}
            />
          </View>
        ) : (
          <View style={s.group}>
            {email ? null : (
              <Text style={s.none}>{t("account.recoveryEmail.none")}</Text>
            )}
            {form}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: D.bg },
  content: { paddingHorizontal: 20, paddingTop: 16, gap: 8 },
  intro: { ...sf.regular, fontSize: 15, lineHeight: 21, color: P.quiet },
  group: { gap: 16, marginTop: 12 },
  current: {
    gap: 4,
    padding: 16,
    borderRadius: 14,
    backgroundColor: D.card,
  },
  kicker: { ...sf.semibold, fontSize: 13, color: P.quiet },
  email: { ...sf.semibold, fontSize: 17, color: P.inkOnNight },
  none: { ...sf.medium, fontSize: 15, lineHeight: 21, color: P.inkOnNight },
});
