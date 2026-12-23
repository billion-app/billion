/**
 * A person's public profile in the Trillion debate: their name,
 * whether they passed the skills check, the counts they chose to show, and
 * their recent posts and mind changes. Your own profile shows everything.
 */
import type { ReactNode } from "react";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import type { ProfileStat } from "@acme/validators";

import type { RouterOutputs } from "~/utils/api";
import { failWith, refreshDebates } from "~/components/debate/actions";
import { ActivityRow } from "~/components/debate/karma/ActivityRow";
import { LoadFailed, PostSkeleton } from "~/components/debate/karma/parts";
import {
  activity,
  firstName,
  showsNoCounts,
} from "~/components/debate/karma/profile-view";
import {
  ProfileIdentity,
  ProfileSections,
  SkillBadges,
  TILE_RADIUS,
} from "~/components/debate/karma/sections";
import {
  D,
  DebateSymbol,
  fadeIn,
  haptic,
  listLayout,
  PressScale,
  SkeletonBlock,
} from "~/components/debate/kit";
import { NavBar } from "~/components/debate/ui";
import { ShareMindButton } from "~/components/share/ShareMindButton";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { trpc, trpcClient } from "~/utils/api";

type Profile = RouterOutputs["debate"]["profile"];
type ShownProfile = Extract<Profile, { blockedByYou: false }>;

export default function ProfileScreen() {
  const { t } = useAppTranslation();
  const insets = useSafeAreaInsets();
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const profile = useQuery(trpc.debate.profile.queryOptions({ userId }));
  const gone = profile.error?.data?.code === "NOT_FOUND";

  let body: ReactNode;
  if (gone) body = <Gone />;
  else if (profile.isError)
    body = <LoadFailed onRetry={() => void profile.refetch()} />;
  else if (!profile.data) body = <ProfileSkeleton />;
  else if (profile.data.blockedByYou)
    body = <BlockedProfile profile={profile.data} userId={userId} />;
  else body = <ProfileBody profile={profile.data} />;

  return (
    <View style={styles.screen}>
      <NavBar title={t("karma.profile.title")} />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 40 },
        ]}
      >
        {body}
      </ScrollView>
    </View>
  );
}

function ProfileBody({ profile }: { profile: ShownProfile }) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const first = firstName(profile.name);
  const recent = activity(profile.recent);
  const settings = profile.settings;
  const editVisibility = () => {
    haptic.tap();
    router.push("/settings/public-profile");
  };
  const hidden = (stat: ProfileStat) =>
    settings !== undefined && !settings[stat];

  return (
    <View>
      <ProfileIdentity name={profile.name} mascot={profile.mascot} />
      {profile.isYou ? (
        <PressScale
          style={styles.edit}
          onPress={editVisibility}
          accessibilityRole="button"
          accessibilityLabel={t("karma.profile.edit")}
          hitSlop={8}
        >
          <DebateSymbol name="eye" size={15} color={D.text} />
          <Text style={styles.editText} maxFontSizeMultiplier={1.6}>
            {t("karma.profile.edit")}
          </Text>
        </PressScale>
      ) : null}
      {profile.skillsPassed.length > 0 ? (
        <SkillBadges
          passed={profile.skillsPassed}
          passedAt={profile.checkPassedAt}
          entrance
        />
      ) : null}

      {showsNoCounts(profile) ? (
        <Text style={styles.note}>
          {t("karma.profile.nothingShown", { name: first })}
        </Text>
      ) : null}

      {showsNoCounts(profile) ? null : (
        <View style={styles.sections}>
          <ProfileSections
            stats={profile.stats}
            frameworks={profile.frameworks}
            frameworksTitle={
              profile.isYou
                ? t("karma.profile.frameworksYours")
                : t("karma.profile.frameworksOf", { name: first })
            }
            entrance
            onMarkerPress={editVisibility}
            marker={(stat) => (hidden(stat) ? "hidden" : undefined)}
            spokenNote={(stat) =>
              hidden(stat) ? t("karma.profile.hiddenFromOthers") : undefined
            }
          />
        </View>
      )}

      {profile.isYou ? (
        <Animated.Text layout={listLayout} style={styles.note}>
          {t("karma.profile.ownNote")}
        </Animated.Text>
      ) : showsNoCounts(profile) ? null : (
        <Animated.Text layout={listLayout} style={styles.note}>
          {t("karma.profile.chose", { name: first })}
        </Animated.Text>
      )}

      <Animated.View layout={listLayout} style={styles.recent}>
        {recent.length === 0 ? (
          <Text style={styles.empty}>
            {profile.isYou
              ? t("karma.profile.noActivityYours")
              : t("karma.profile.noActivity", { name: first })}
          </Text>
        ) : (
          recent.map((item) => (
            <View key={item.key}>
              <ActivityRow
                item={item}
                name={profile.name}
                isYou={profile.isYou}
              />
              {profile.isYou && item.type === "mind" ? (
                <View style={styles.shareOwn}>
                  <ShareMindButton postId={item.postId} />
                </View>
              ) : null}
            </View>
          ))
        )}
      </Animated.View>
    </View>
  );
}

/** Someone the reader blocked: who it is, and a way to unblock. */
function BlockedProfile({
  profile,
  userId,
}: {
  profile: Profile;
  userId: string;
}) {
  const { t } = useAppTranslation();
  const [busy, setBusy] = useState(false);
  const unblock = () => {
    haptic.tap();
    setBusy(true);
    trpcClient.debate.unblock
      .mutate({ userId })
      .then(() => refreshDebates())
      .catch((error: unknown) => failWith(error, t))
      .finally(() => setBusy(false));
  };
  return (
    <View>
      <ProfileIdentity name={profile.name} mascot={profile.mascot} />
      <Text style={styles.note}>{t("debate.profile.blocked")}</Text>
      <PressScale
        style={styles.edit}
        onPress={unblock}
        disabled={busy}
        accessibilityRole="button"
        accessibilityState={{ busy }}
        accessibilityLabel={t("blocked.unblockA11y", { name: profile.name })}
        hitSlop={8}
      >
        <DebateSymbol
          name="person.crop.circle.badge.checkmark"
          size={15}
          color={D.text}
        />
        <Text style={styles.editText} maxFontSizeMultiplier={1.6}>
          {t("blocked.unblock")}
        </Text>
      </PressScale>
    </View>
  );
}

function Gone() {
  const { t } = useAppTranslation();
  return (
    <Animated.View entering={fadeIn} style={styles.gone}>
      <DebateSymbol
        name="person.crop.circle.badge.xmark"
        color={D.muted}
        size={36}
      />
      <Text style={styles.goneTitle} accessibilityRole="header">
        {t("karma.profile.goneTitle")}
      </Text>
      <Text style={styles.goneBody}>{t("karma.profile.goneBody")}</Text>
    </Animated.View>
  );
}

function ProfileSkeleton() {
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
      <View style={styles.recent}>
        <PostSkeleton />
        <PostSkeleton />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: D.bg },
  content: { paddingHorizontal: 20, paddingTop: 12 },
  edit: {
    alignSelf: "flex-start",
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 36,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 18,
    backgroundColor: D.button,
  },
  editText: { flexShrink: 1, color: D.text, fontSize: 15, fontWeight: "600" },
  sections: { marginTop: 20, gap: 10 },
  note: { color: D.muted, fontSize: 15, lineHeight: 20, marginTop: 12 },
  recent: { marginTop: 24 },
  shareOwn: { paddingLeft: 48, marginTop: -8, paddingBottom: 16 },
  empty: { color: D.muted, fontSize: 16, lineHeight: 22, paddingVertical: 16 },
  skeletonIdentity: { flexDirection: "row", alignItems: "center", gap: 16 },
  skeletonRow: { flexDirection: "row", justifyContent: "space-between" },
  gone: { alignItems: "center", gap: 10, paddingVertical: 64 },
  goneTitle: { color: D.text, fontSize: 18, fontWeight: "700" },
  goneBody: {
    color: D.muted,
    fontSize: 16,
    lineHeight: 22,
    textAlign: "center",
  },
});
