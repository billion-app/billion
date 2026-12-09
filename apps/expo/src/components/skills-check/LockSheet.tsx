/**
 * What a locked verb says when tapped: what unlocks it, that the check is
 * about how you argue and not what you believe, and how long it takes.
 * Reading it needs no account; starting the check does.
 */
import { Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";

import type { LockedVerb } from "./navigation";
import { useRequireSignIn } from "~/components/account/SignInRequest";
import { D } from "~/components/debate/kit";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { openSkillsCheck } from "./navigation";
import { Button, s, SIDE_MARGIN } from "./parts";

export function LockSheet({
  verb,
  author,
}: {
  verb: LockedVerb;
  author?: string;
}) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const requireSignIn = useRequireSignIn();
  return (
    <View
      style={{
        backgroundColor: D.card,
        paddingHorizontal: SIDE_MARGIN,
        paddingTop: 28,
        paddingBottom: Math.max(insets.bottom, 16) + 8,
        gap: 8,
      }}
    >
      <Text
        style={[s.h1, { fontSize: 22, lineHeight: 28 }]}
        accessibilityRole="header"
      >
        {t(
          verb === "argument"
            ? "skillsCheck.lock.titleArgument"
            : "skillsCheck.lock.title",
        )}
      </Text>
      <Text style={[s.muted, { fontSize: 16, lineHeight: 22 }]}>
        {t("skillsCheck.lock.body")}
      </Text>
      <View style={{ marginTop: 16, gap: 4 }}>
        <Button
          label={t("skillsCheck.lock.see")}
          onPress={() =>
            requireSignIn(t("skillsCheck.lock.signIn"), () =>
              openSkillsCheck(router, {
                from: "debate",
                ...(author ? { author } : {}),
                replace: true,
              }),
            )
          }
        />
        <Button
          tone="plain"
          label={t("skillsCheck.lock.notNow")}
          onPress={() => router.back()}
        />
      </View>
    </View>
  );
}
