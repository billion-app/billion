/**
 * What others see on your debate profile (#455 P10). Every count starts
 * hidden; each toggle saves on its own and rolls back if the save fails.
 * It wears the debate screens' nav bar, since it's reached from a profile.
 */
import {
  AccessibilityInfo,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { ProfileStat } from "@acme/validators";
import { PROFILE_STATS } from "@acme/validators";

import { useRequireSignIn } from "~/components/account/SignInRequest";
import { LoadFailed } from "~/components/debate/karma/parts";
import {
  D,
  DebateSymbol,
  fadeIn,
  haptic,
  PressScale,
  SkeletonBlock,
  SYMBOL,
} from "~/components/debate/kit";
import { NavBar } from "~/components/debate/ui";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { trpc } from "~/utils/api";
import { authClient } from "~/utils/auth";

type Settings = Record<ProfileStat, boolean>;

export default function PublicProfileSettings() {
  const { t } = useAppTranslation();
  const insets = useSafeAreaInsets();
  const { data: session, isPending } = authClient.useSession();
  return (
    <View style={styles.screen}>
      <NavBar title={t("karma.settings.title")} />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 40 },
        ]}
      >
        <Text style={styles.intro}>{t("karma.settings.intro")}</Text>
        {isPending ? (
          <ToggleSkeleton />
        ) : session ? (
          <Toggles userId={session.user.id} />
        ) : (
          <SignInFirst />
        )}
      </ScrollView>
    </View>
  );
}

function Toggles({ userId }: { userId: string }) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const key = trpc.debate.profileSettings.queryKey();
  const settings = useQuery(trpc.debate.profileSettings.queryOptions());
  const save = useMutation(
    trpc.debate.setProfileSettings.mutationOptions({
      onMutate: async (next) => {
        await queryClient.cancelQueries({ queryKey: key });
        const before = queryClient.getQueryData<Settings>(key);
        queryClient.setQueryData(key, next);
        return { before };
      },
      onError: (_error, _next, context) => {
        if (context?.before) queryClient.setQueryData(key, context.before);
        haptic.error();
        AccessibilityInfo.announceForAccessibility(
          t("karma.settings.saveFailed"),
        );
      },
      onSettled: () => {
        // Later toggles already wrote what they want; only the last settles.
        const mutationKey = trpc.debate.setProfileSettings.mutationKey();
        if (queryClient.isMutating({ mutationKey }) > 1) return;
        void queryClient.invalidateQueries({ queryKey: key });
        void queryClient.invalidateQueries(
          trpc.debate.profile.queryFilter({ userId }),
        );
      },
    }),
  );

  if (settings.isError)
    return <LoadFailed onRetry={() => void settings.refetch()} />;
  if (!settings.data) return <ToggleSkeleton />;
  const current = settings.data;

  return (
    <Animated.View entering={fadeIn}>
      <View style={styles.card}>
        {PROFILE_STATS.map((stat, i) => {
          const label = t(`karma.settings.stat.${stat}`);
          return (
            <View key={stat} style={[styles.row, i > 0 && styles.divider]}>
              <Text style={styles.label}>{label}</Text>
              <Switch
                value={current[stat]}
                onValueChange={(value) =>
                  save.mutate({ ...current, [stat]: value })
                }
                trackColor={{ false: D.button, true: D.text }}
                thumbColor={current[stat] ? D.onAccent : D.text}
                ios_backgroundColor={D.button}
                accessibilityLabel={label}
              />
            </View>
          );
        })}
      </View>
      {save.isError ? (
        <Animated.Text
          entering={fadeIn}
          style={styles.error}
          accessibilityLiveRegion="polite"
        >
          {t("karma.settings.saveFailed")}
        </Animated.Text>
      ) : null}
      <Text style={styles.footer}>{t("karma.settings.never")}</Text>
      <PressScale
        style={styles.link}
        onPress={() => {
          haptic.tap();
          router.push({
            pathname: "/debate/profile/[userId]",
            params: { userId },
          });
        }}
        accessibilityRole="link"
        accessibilityLabel={t("karma.settings.seeProfile")}
      >
        <Text style={styles.linkText}>{t("karma.settings.seeProfile")}</Text>
        <DebateSymbol name={SYMBOL.chevron} color={D.muted} size={13} />
      </PressScale>
    </Animated.View>
  );
}

function SignInFirst() {
  const { t } = useAppTranslation();
  const requireSignIn = useRequireSignIn();
  return (
    <Animated.View entering={fadeIn} style={styles.signIn}>
      <Text style={styles.footer}>{t("karma.settings.signInBody")}</Text>
      <PressScale
        style={styles.signInButton}
        onPress={() =>
          requireSignIn(t("karma.settings.signInBody"), () => undefined)
        }
        accessibilityRole="button"
        accessibilityLabel={t("karma.review.signIn")}
      >
        <Text style={styles.signInText}>{t("karma.review.signIn")}</Text>
      </PressScale>
    </Animated.View>
  );
}

function ToggleSkeleton() {
  return (
    <View style={styles.card} accessibilityElementsHidden>
      {PROFILE_STATS.map((stat, i) => (
        <View key={stat} style={[styles.row, i > 0 && styles.divider]}>
          <SkeletonBlock width="55%" />
          <SkeletonBlock width={51} height={31} radius={16} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: D.bg },
  content: { paddingHorizontal: 20, paddingTop: 16 },
  intro: { color: D.muted, fontSize: 16, lineHeight: 22, marginBottom: 16 },
  card: { backgroundColor: D.card, borderRadius: 14, overflow: "hidden" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    minHeight: 58,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: D.hair },
  label: { flex: 1, color: D.text, fontSize: 16, lineHeight: 21 },
  error: { color: D.danger, fontSize: 15, lineHeight: 20, marginTop: 12 },
  footer: { color: D.muted, fontSize: 15, lineHeight: 20, marginTop: 12 },
  link: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    minHeight: 44,
    marginTop: 16,
  },
  linkText: { color: D.text, fontSize: 16, fontWeight: "600" },
  signIn: { alignItems: "flex-start", gap: 12 },
  signInButton: {
    minHeight: 48,
    paddingHorizontal: 22,
    borderRadius: 24,
    backgroundColor: D.text,
    justifyContent: "center",
  },
  signInText: { color: D.onAccent, fontSize: 16, fontWeight: "700" },
});
