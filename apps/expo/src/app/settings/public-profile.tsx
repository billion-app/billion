/**
 * What others see on your debate profile, as the profile itself: tap a
 * part to show or hide it. Every count starts hidden; each tap saves on its
 * own and rolls back if the save fails. It wears the debate screens' nav
 * bar, since it's reached from a profile.
 */
import {
  AccessibilityInfo,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { DebateMascot, ProfileStat } from "@acme/validators";

import { useRequireSignIn } from "~/components/account/SignInRequest";
import { LoadFailed } from "~/components/debate/karma/parts";
import {
  ProfileIdentity,
  ProfileSections,
  SkillBadges,
  TILE_RADIUS,
} from "~/components/debate/karma/sections";
import { VisibilityTile } from "~/components/debate/karma/VisibilityTile";
import {
  D,
  DebateSymbol,
  fadeIn,
  haptic,
  PressScale,
  SkeletonBlock,
  SYMBOL,
} from "~/components/debate/kit";
import { mascotFor } from "~/components/debate/Mascot";
import { MascotPicker } from "~/components/debate/MascotPicker";
import { Chip, M, NavBar } from "~/components/debate/ui";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { trpc } from "~/utils/api";
import { authClient } from "~/utils/auth";

type Settings = Record<ProfileStat, boolean> & {
  mascot: DebateMascot | null;
};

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
          <PreviewSkeleton />
        ) : session ? (
          <Preview userId={session.user.id} />
        ) : (
          <SignInFirst />
        )}
      </ScrollView>
    </View>
  );
}

function Preview({ userId }: { userId: string }) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const key = trpc.debate.profileSettings.queryKey();
  const settings = useQuery(trpc.debate.profileSettings.queryOptions());
  // Your own profile carries every count, so a hidden part can be drawn
  // the moment it is shown again.
  const profile = useQuery(trpc.debate.profile.queryOptions({ userId }));
  const save = useMutation(
    trpc.debate.setProfileSettings.mutationOptions({
      onMutate: async (next) => {
        await queryClient.cancelQueries({ queryKey: key });
        const before = queryClient.getQueryData<Settings>(key);
        queryClient.setQueryData<Settings>(key, (old) =>
          old ? { ...old, ...next } : old,
        );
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
        // Later taps already wrote what they want; only the last settles.
        const mutationKey = trpc.debate.setProfileSettings.mutationKey();
        if (queryClient.isMutating({ mutationKey }) > 1) return;
        void queryClient.invalidateQueries({ queryKey: key });
        void queryClient.invalidateQueries(
          trpc.debate.profile.queryFilter({ userId }),
        );
      },
    }),
  );

  const pick = useMutation(
    trpc.debate.setMascot.mutationOptions({
      onMutate: async ({ mascot }) => {
        await queryClient.cancelQueries({ queryKey: key });
        const before = queryClient.getQueryData<Settings>(key);
        queryClient.setQueryData<Settings>(key, (old) =>
          old ? { ...old, mascot } : old,
        );
        return { before };
      },
      onError: (_error, _next, context) => {
        if (context?.before) queryClient.setQueryData(key, context.before);
        haptic.error();
        AccessibilityInfo.announceForAccessibility(
          t("karma.settings.saveFailed"),
        );
      },
      // Every debate screen draws the new picture.
      onSettled: () =>
        void queryClient.invalidateQueries({
          queryKey: trpc.debate.pathKey(),
        }),
    }),
  );

  if (settings.isError || profile.isError)
    return (
      <LoadFailed
        onRetry={() => {
          void settings.refetch();
          void profile.refetch();
        }}
      />
    );
  if (!settings.data || !profile.data) return <PreviewSkeleton />;
  const current = settings.data;
  const { name, stats, frameworks, skillsPassed, checkPassedAt } = profile.data;

  const hiddenLabel = (stat: ProfileStat) => {
    if (stat === "karma") return t("karma.profile.karma");
    if (stat === "frameworks") return t("karma.profile.frameworksYours");
    return t(`karma.profile.count.${stat}`, { count: stats[stat] ?? 0 });
  };

  return (
    <Animated.View entering={fadeIn}>
      <View
        accessible
        accessibilityLabel={t("karma.settings.alwaysShownSpoken", { name })}
      >
        <ProfileIdentity
          name={name}
          mascot={current.mascot}
          right={
            <View style={styles.lock}>
              <DebateSymbol name={SYMBOL.lock} size={12} color={D.muted} />
              <Text style={styles.lockText} maxFontSizeMultiplier={1.6}>
                {t("karma.settings.alwaysShown")}
              </Text>
            </View>
          }
        />
      </View>
      <View style={styles.picture}>
        <Text style={styles.pictureTitle} accessibilityRole="header">
          {t("debate.picture.title")}
        </Text>
        <Text style={styles.pictureHint}>{t("debate.picture.hint")}</Text>
        <MascotPicker
          value={mascotFor(name, current.mascot)}
          onChange={(mascot) => {
            haptic.tap();
            pick.mutate({ mascot });
          }}
        />
      </View>
      {skillsPassed.length > 0 ? (
        <SkillBadges passed={skillsPassed} passedAt={checkPassedAt} />
      ) : null}

      <View style={styles.sections}>
        <ProfileSections
          stats={stats}
          frameworks={frameworks}
          frameworksTitle={t("karma.profile.frameworksYours")}
          interactive={false}
          markerLabels
          marker={(stat) => (current[stat] ? "shown" : undefined)}
          frame={(stat, tile) => (
            <VisibilityTile
              shown={current[stat]}
              name={t(`karma.settings.stat.${stat}`)}
              hiddenLabel={hiddenLabel(stat)}
              onToggle={() =>
                save.mutate({ ...current, [stat]: !current[stat] })
              }
            >
              {tile}
            </VisibilityTile>
          )}
        />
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
      <Chip
        label={t("karma.settings.seeProfile")}
        symbol="person.crop.circle"
        style={styles.link}
        onPress={() => {
          haptic.tap();
          router.push({
            pathname: "/debate/profile/[userId]",
            params: { userId },
          });
        }}
      />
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

function PreviewSkeleton() {
  return (
    <View accessibilityElementsHidden>
      <View style={styles.skeletonIdentity}>
        <SkeletonBlock width={60} height={60} radius={30} />
        <SkeletonBlock width="45%" height={24} />
      </View>
      <View style={styles.sections}>
        <SkeletonBlock width="100%" height={110} radius={TILE_RADIUS} />
        <View style={styles.skeletonRow}>
          <SkeletonBlock width="53%" height={172} radius={TILE_RADIUS} />
          <SkeletonBlock width="44%" height={172} radius={TILE_RADIUS} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: D.bg },
  content: { paddingHorizontal: M, paddingTop: 16 },
  intro: { color: D.muted, fontSize: 16, lineHeight: 22, marginBottom: 20 },
  lock: { flexDirection: "row", alignItems: "center", gap: 5 },
  picture: { marginTop: 20, gap: 4 },
  pictureTitle: { color: D.text, fontSize: 17, fontWeight: "600" },
  pictureHint: {
    color: D.muted,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 10,
  },
  lockText: { color: D.muted, fontSize: 13 },
  sections: { marginTop: 20 },
  skeletonIdentity: { flexDirection: "row", alignItems: "center", gap: 16 },
  skeletonRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 10,
  },
  error: { color: D.danger, fontSize: 15, lineHeight: 20, marginTop: 12 },
  footer: { color: D.muted, fontSize: 15, lineHeight: 20, marginTop: 16 },
  link: { marginTop: 20 },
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
