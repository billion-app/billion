/**
 * Why a post shows its two grey lines (#455 §7.3): who changed their mind and
 * what did it, then how the people who challenged it judged the way it's
 * argued. A form sheet with detents; swipe down to dismiss.
 */
import {
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import type { RouterOutputs } from "~/utils/api";
import { MindChangeRow } from "~/components/debate/karma/MindChangeRow";
import { LoadFailed, PostSkeleton } from "~/components/debate/karma/parts";
import { tickedChecks } from "~/components/debate/karma/review-choices";
import { D, fadeIn, PressScale, SkeletonBlock } from "~/components/debate/kit";
import { useFitSheetStyle } from "~/components/debate/sheet-fit";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { trpc } from "~/utils/api";

type Post = RouterOutputs["debate"]["thread"]["post"];

export default function WhySheet() {
  const { t } = useAppTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const fit = useFitSheetStyle();
  // The sheet takes its height from the scroll view, which grows with its
  // content up to the screen and scrolls beyond it.
  const maxHeight = useWindowDimensions().height - insets.top - 10;
  const { postId } = useLocalSearchParams<{ postId: string }>();
  const thread = useQuery(trpc.debate.thread.queryOptions({ postId }));
  const why = useQuery(trpc.debate.why.queryOptions({ postId }));
  const post = thread.data?.post;
  const failed = thread.isError || why.isError;
  const retry = () => {
    void thread.refetch();
    void why.refetch();
  };

  return (
    // The ScrollView is the sheet's root: a native form sheet lays a nested
    // scroll view over the header above it.
    <ScrollView
      style={[styles.sheet, { maxHeight }, fit]}
      contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
    >
      <View style={styles.header}>
        <View style={styles.headerSide} />
        <Text
          style={styles.title}
          accessibilityRole="header"
          numberOfLines={2}
          maxFontSizeMultiplier={1.6}
        >
          {post ? titleOf(post, t) : ""}
        </Text>
        <View style={[styles.headerSide, styles.headerEnd]}>
          <PressScale
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel={t("karma.why.done")}
            hitSlop={10}
          >
            <Text style={styles.done} maxFontSizeMultiplier={1.6}>
              {t("karma.why.done")}
            </Text>
          </PressScale>
        </View>
      </View>
      <View style={styles.content}>
        {failed ? (
          <LoadFailed onRetry={retry} />
        ) : !post || !why.data ? (
          <WhySkeleton />
        ) : (
          <WhyBody post={post} why={why.data} />
        )}
      </View>
    </ScrollView>
  );
}

function titleOf(post: Post, t: ReturnType<typeof useAppTranslation>["t"]) {
  if (post.author.kind !== "person") return t("karma.why.titleOther");
  return post.author.isYou
    ? t(`karma.why.titleYours.${post.kind}`)
    : t(`karma.why.title.${post.kind}`, { name: post.author.name });
}

function WhyBody({
  post,
  why,
}: {
  post: Post;
  why: RouterOutputs["debate"]["why"];
}) {
  const { t } = useAppTranslation();
  const { yes, of } = post.signals.wellArgued;
  const ticks = tickedChecks(why.reviews);
  return (
    <Animated.View entering={fadeIn}>
      <Text style={styles.heading} accessibilityRole="header">
        {t("karma.why.minds", { count: why.mindChanges.length })}
      </Text>
      {why.mindChanges.length === 0 ? (
        <Text style={styles.empty}>{t("karma.why.noMinds")}</Text>
      ) : (
        why.mindChanges.map((change) => (
          <MindChangeRow
            key={`${change.author.kind === "person" ? change.author.id : ""}:${change.createdAt.getTime()}`}
            change={change}
            postId={post.id}
          />
        ))
      )}

      <View style={styles.rule} />

      {yes > 0 ? (
        <>
          <Text style={styles.heading} accessibilityRole="header">
            {t("karma.why.wellArgued", { count: yes })}
          </Text>
          <Text style={styles.caption}>{t("karma.why.onlyChallengers")}</Text>
        </>
      ) : (
        // Nothing to count yet: a quiet line, like an empty list.
        <Text style={styles.empty}>
          {t(
            of > 0 ? "karma.why.wellArguedNoneYet" : "karma.why.noChallengers",
          )}
        </Text>
      )}
      {ticks.length > 0 ? (
        <View style={styles.card}>
          {ticks.map(({ check, ticks: count }, i) => {
            const label = t(`karma.check.${check}`);
            return (
              <View
                key={check}
                style={[styles.checkRow, i > 0 && styles.checkDivider]}
                accessible
                accessibilityLabel={t("karma.why.ticks", { label, count })}
              >
                <Text style={styles.checkLabel}>{label}</Text>
                <Text style={styles.checkCount}>{count}</Text>
              </View>
            );
          })}
        </View>
      ) : null}
    </Animated.View>
  );
}

function WhySkeleton() {
  return (
    <View accessibilityElementsHidden>
      <SkeletonBlock width="50%" height={18} />
      <PostSkeleton />
      <PostSkeleton />
      <View style={styles.rule} />
      <SkeletonBlock width="80%" height={18} />
      <SkeletonBlock
        width="100%"
        height={96}
        radius={14}
        style={styles.cardSkeleton}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flexGrow: 0, backgroundColor: D.sheet },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 20,
    paddingBottom: 14,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.hair,
  },
  headerSide: { width: 72 },
  headerEnd: { alignItems: "flex-end" },
  title: {
    flex: 1,
    textAlign: "center",
    color: D.text,
    fontSize: 17,
    fontWeight: "700",
  },
  done: { color: D.text, fontSize: 17 },
  content: { paddingHorizontal: 16, paddingTop: 20 },
  heading: {
    color: D.text,
    fontSize: 17,
    fontWeight: "700",
    lineHeight: 23,
    marginBottom: 4,
  },
  empty: { color: D.muted, fontSize: 16, lineHeight: 22, paddingVertical: 8 },
  rule: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: D.hair,
    marginVertical: 20,
  },
  caption: { color: D.muted, fontSize: 15, lineHeight: 20, marginBottom: 16 },
  card: { backgroundColor: D.card, borderRadius: 14, overflow: "hidden" },
  checkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 52,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  checkDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: D.hair,
  },
  checkLabel: { flex: 1, color: D.text, fontSize: 16, lineHeight: 21 },
  checkCount: {
    color: D.muted,
    fontSize: 16,
    fontVariant: ["tabular-nums"],
  },
  cardSkeleton: { marginTop: 16 },
});
