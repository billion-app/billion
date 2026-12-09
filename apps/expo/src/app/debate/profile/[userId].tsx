/**
 * A person's public profile in the Trillion debate (#455 §7.3): their name,
 * whether they passed the skills check, the counts they chose to show, and
 * their recent posts and mind changes. Your own profile shows everything.
 */
import type { ReactNode } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import type { RouterOutputs } from "~/utils/api";
import { ActivityRow } from "~/components/debate/karma/ActivityRow";
import { KarmaTotal } from "~/components/debate/karma/KarmaTotal";
import {
  Initials,
  LoadFailed,
  PostSkeleton,
} from "~/components/debate/karma/parts";
import {
  activity,
  firstName,
  frameworkRows,
  shownCounts,
  showsNoCounts,
} from "~/components/debate/karma/profile-view";
import {
  D,
  DebateSymbol,
  fadeIn,
  haptic,
  listLayout,
  PressScale,
  RollingCount,
  SkeletonBlock,
  SYMBOL,
} from "~/components/debate/kit";
import { NavBar } from "~/components/debate/ui";
import { ShareMindButton } from "~/components/share/ShareMindButton";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { trpc } from "~/utils/api";

type Profile = RouterOutputs["debate"]["profile"];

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

function ProfileBody({ profile }: { profile: Profile }) {
  const { t, formatDate } = useAppTranslation();
  const router = useRouter();
  const first = firstName(profile.name);
  const counts = shownCounts(profile.stats);
  const frameworks = frameworkRows(profile.frameworks);
  const recent = activity(profile.recent);

  return (
    <Animated.View entering={fadeIn}>
      <View style={styles.identity}>
        <Initials name={profile.name} size={60} />
        <View style={styles.identityText}>
          <Text style={styles.name} accessibilityRole="header">
            {profile.name}
          </Text>
        </View>
        {profile.isYou ? (
          <PressScale
            style={styles.edit}
            onPress={() => {
              haptic.tap();
              router.push("/settings/public-profile");
            }}
            accessibilityRole="button"
            accessibilityLabel={t("karma.profile.edit")}
            accessibilityHint={t("karma.profile.editHint")}
            hitSlop={8}
          >
            <Text style={styles.editText}>{t("karma.profile.edit")}</Text>
          </PressScale>
        ) : null}
      </View>
      {profile.checkPassedAt ? (
        // Its own line, so the date never wraps beside Edit.
        <Text style={styles.passed}>
          {t("karma.profile.passed", {
            date: formatDate(
              profile.checkPassedAt,
              { month: "short", year: "numeric" },
              { calendar: false },
            ),
          })}
        </Text>
      ) : null}

      {showsNoCounts(profile) ? (
        <Text style={styles.note}>
          {t("karma.profile.nothingShown", { name: first })}
        </Text>
      ) : null}

      {profile.stats.karma !== undefined ? (
        <View style={styles.karma}>
          <KarmaTotal value={profile.stats.karma} />
        </View>
      ) : null}

      {counts.length > 0 ? (
        <View style={styles.counts}>
          {counts.map(({ stat, value }) => {
            const label = t(`karma.profile.count.${stat}`, {
              count: value,
            });
            return (
              <View
                key={stat}
                style={styles.count}
                accessible
                accessibilityLabel={`${value}, ${label}`}
              >
                <RollingCount value={value} style={styles.countNumber} />
                <Text style={styles.countLabel}>{label}</Text>
              </View>
            );
          })}
        </View>
      ) : null}

      {profile.frameworks ? (
        <Animated.View layout={listLayout} style={styles.frameworks}>
          <Text style={styles.sectionLabel} accessibilityRole="header">
            {profile.isYou
              ? t("karma.profile.frameworksYours")
              : t("karma.profile.frameworksOf", { name: first })}
          </Text>
          {frameworks.length > 0 ? (
            <View style={styles.card}>
              {frameworks.map(({ framework, posts }, i) => {
                const label = t(`karma.framework.${framework}`);
                const count = t("karma.profile.frameworkPosts", {
                  count: posts,
                });
                return (
                  <PressScale
                    key={framework}
                    style={[styles.cardRow, i > 0 && styles.cardDivider]}
                    scaleTo={0.99}
                    onPress={() =>
                      router.push({
                        pathname: "/debate/framework/[framework]",
                        params: { framework },
                      })
                    }
                    accessibilityRole="link"
                    accessibilityLabel={`${label}, ${count}. ${t("karma.profile.frameworkOpen")}`}
                  >
                    <Text style={styles.cardLabel}>{label}</Text>
                    <Text style={styles.cardValue}>{count}</Text>
                    <DebateSymbol
                      name={SYMBOL.chevron}
                      size={14}
                      color={D.faint}
                    />
                  </PressScale>
                );
              })}
            </View>
          ) : (
            <Text style={styles.note}>{t("karma.profile.frameworksNone")}</Text>
          )}
          {profile.isYou ? null : (
            <Text style={styles.note}>
              {t("karma.profile.chose", { name: first })}
            </Text>
          )}
        </Animated.View>
      ) : null}

      {profile.isYou ? (
        <Animated.Text layout={listLayout} style={styles.note}>
          {t("karma.profile.ownNote")}
        </Animated.Text>
      ) : null}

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
    </Animated.View>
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
      <View style={styles.identity}>
        <SkeletonBlock width={60} height={60} radius={30} />
        <View style={styles.identityText}>
          <SkeletonBlock width="50%" height={22} />
          <SkeletonBlock width="75%" />
        </View>
      </View>
      <SkeletonBlock width={140} height={44} radius={10} style={styles.karma} />
      <View style={styles.counts}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={styles.count}>
            <SkeletonBlock width={28} height={20} />
            <SkeletonBlock width="80%" />
          </View>
        ))}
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
  identity: { flexDirection: "row", alignItems: "center", gap: 16 },
  identityText: { flex: 1, gap: 4 },
  name: { color: D.text, fontSize: 26, fontWeight: "800" },
  passed: { color: D.muted, fontSize: 15, lineHeight: 20, marginTop: 12 },
  edit: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: D.button,
    justifyContent: "center",
  },
  editText: { color: D.text, fontSize: 15, fontWeight: "600" },
  karma: { marginTop: 24 },
  counts: {
    flexDirection: "row",
    flexWrap: "wrap",
    rowGap: 12,
    columnGap: 16,
    marginTop: 16,
  },
  // Equal columns, so the labels wrap evenly; narrow screens wrap the row.
  count: { flexGrow: 1, flexBasis: 0, minWidth: 90, gap: 4 },
  countNumber: { color: D.text, fontSize: 20, fontWeight: "800" },
  countLabel: { color: D.muted, fontSize: 15, lineHeight: 20 },
  frameworks: { marginTop: 24, gap: 10 },
  sectionLabel: { color: D.muted, fontSize: 15 },
  card: { backgroundColor: D.card, borderRadius: 14, overflow: "hidden" },
  cardRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 52,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  cardDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: D.hair,
  },
  cardLabel: { flex: 1, color: D.text, fontSize: 16 },
  cardValue: { color: D.text, fontSize: 16, fontVariant: ["tabular-nums"] },
  note: { color: D.muted, fontSize: 15, lineHeight: 20, marginTop: 12 },
  recent: { marginTop: 24 },
  shareOwn: { paddingLeft: 48, marginTop: -8, paddingBottom: 16 },
  empty: { color: D.muted, fontSize: 16, lineHeight: 22, paddingVertical: 16 },
  gone: { alignItems: "center", gap: 10, paddingVertical: 64 },
  goneTitle: { color: D.text, fontSize: 18, fontWeight: "700" },
  goneBody: {
    color: D.muted,
    fontSize: 16,
    lineHeight: 22,
    textAlign: "center",
  },
});
