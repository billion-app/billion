import { useCallback, useRef, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect, useRouter, useScrollToTop } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import type { RouterOutputs } from "~/utils/api";
import { useRequireSignIn } from "~/components/account/SignInRequest";
import { ProfileFace } from "~/components/DigestProfileMark";
import { PuzzleEntry } from "~/components/puzzle/PuzzleEntry";
import { Masthead } from "~/components/ui/Masthead";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { useTabBarScroll } from "~/hooks/useTabBarMinimize";
import { DigestPalette as P, sf, TAB_BAR_CLEARANCE } from "~/styles";
import { trpc } from "~/utils/api";
import { showCaughtUp } from "~/utils/debates-caught-up";
import { Glyph } from "../debate/glyphs";
import { D, SkeletonBlock } from "../debate/kit";
import { Mascot } from "../debate/Mascot";
import { debateHow } from "../debate/model/how-sheet";
import { VERB_PAST } from "../debate/Post";
import {
  Avatar,
  EmptyState,
  ErrorState,
  LinkLine,
  useAuthorName,
} from "../debate/ui";
import { TopicRow } from "./TopicRow";

const WAITING_SHOWN = 2;
const FACE = 32;

export function DebatesScreen() {
  const { t } = useAppTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const requireSignIn = useRequireSignIn();
  const tabBarScroll = useTabBarScroll();
  const page = useRef<ScrollView>(null);
  useScrollToTop(page);

  const viewer = useQuery(trpc.debate.viewer.queryOptions());
  const me = viewer.data?.signedIn ? viewer.data : null;
  const owed = me?.owedCount ?? 0;
  const caughtUp = me ? showCaughtUp(owed, me.lastActiveAt) : false;
  const inbox = useQuery({
    ...trpc.debate.inbox.queryOptions(),
    enabled: owed > 0,
  });
  const topics = useQuery(trpc.debate.topics.queryOptions());

  const { refetch: refetchViewer } = viewer;
  const { refetch: refetchTopics } = topics;
  const { refetch: refetchInbox } = inbox;
  const refresh = useCallback(
    () =>
      Promise.all([
        refetchViewer(),
        refetchTopics(),
        ...(owed ? [refetchInbox()] : []),
      ]),
    [owed, refetchInbox, refetchTopics, refetchViewer],
  );
  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );
  const [refreshing, setRefreshing] = useState(false);

  const openInbox = () =>
    requireSignIn(t("debate.signIn.inbox"), () => router.push("/debate/inbox"));
  const openProfile = () => {
    const show = (userId: string) =>
      router.push({
        pathname: "/debate/profile/[userId]",
        params: { userId },
      });
    if (me) return show(me.userId);
    requireSignIn(t("debatesTab.signInProfile"), () => {
      void refetchViewer().then(({ data }) => {
        if (data?.signedIn) show(data.userId);
      });
    });
  };

  return (
    <View style={s.screen}>
      <Masthead
        title="Trillion"
        subtitle={t("debatesTab.subtitle")}
        actions={
          <>
            <Pressable
              onPress={openInbox}
              style={({ pressed }) => [s.action, pressed && s.pressed]}
              accessibilityRole="button"
              accessibilityLabel={
                owed
                  ? t("debate.inboxCount", { count: owed })
                  : t("debate.inbox.title")
              }
              testID="debates-inbox"
            >
              <Glyph name="inbox" size={24} color={D.text} />
            </Pressable>
            <Pressable
              onPress={openProfile}
              style={({ pressed }) => [s.action, pressed && s.pressed]}
              accessibilityRole="button"
              accessibilityLabel={t("debatesTab.profile")}
              testID="debates-profile"
            >
              {me ? (
                <Mascot name={me.name} mascot={me.mascot} size={FACE} />
              ) : (
                <ProfileFace initials={null} size={FACE} />
              )}
            </Pressable>
          </>
        }
      />
      <ScrollView
        ref={page}
        onScroll={tabBarScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingBottom: TAB_BAR_CLEARANCE + insets.bottom,
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={P.spark}
            onRefresh={() => {
              setRefreshing(true);
              void refresh().finally(() => setRefreshing(false));
            }}
          />
        }
      >
        <Text style={s.intro} maxFontSizeMultiplier={1.8}>
          {t("debatesTab.intro")}
        </Text>
        <View style={s.how}>
          <LinkLine onPress={() => debateHow.open()}>
            <Text style={s.howText} maxFontSizeMultiplier={1.8}>
              {t("debate.how.open")}
            </Text>
          </LinkLine>
        </View>

        {owed && inbox.data?.owed.length ? (
          <View style={s.section}>
            <Text
              style={s.heading}
              accessibilityRole="header"
              maxFontSizeMultiplier={1.35}
            >
              {t("debate.inbox.title")}
            </Text>
            {inbox.data.owed.slice(0, WAITING_SHOWN).map((item) => (
              <OwedRow key={item.request.id} item={item} />
            ))}
            {owed > WAITING_SHOWN ? (
              <Pressable
                onPress={openInbox}
                style={({ pressed }) => [s.all, pressed && s.pressed]}
                accessibilityRole="button"
              >
                <Text style={s.allText} maxFontSizeMultiplier={1.5}>
                  {t("debatesTab.seeAll", { count: owed })}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : caughtUp ? (
          <View style={s.section} testID="debates-caught-up">
            <Text
              style={s.heading}
              accessibilityRole="header"
              maxFontSizeMultiplier={1.35}
            >
              {t("debate.inbox.title")}
            </Text>
            <View style={s.caughtUp} accessible>
              <Glyph name="checked" size={28} color={D.accent} />
              <View style={s.waitingMain}>
                <Text style={s.caughtUpTitle} maxFontSizeMultiplier={1.6}>
                  {t("debatesTab.caughtUp")}
                </Text>
                <Text style={s.waitingContext} maxFontSizeMultiplier={1.6}>
                  {t("debatesTab.caughtUpBody")}
                </Text>
              </View>
            </View>
          </View>
        ) : null}

        <PuzzleEntry />

        <View style={s.section}>
          <Text
            style={s.heading}
            accessibilityRole="header"
            maxFontSizeMultiplier={1.35}
          >
            {t("debatesTab.join")}
          </Text>
          {topics.data?.length ? (
            topics.data.map((topic) => (
              <TopicRow key={topic.key} topic={topic} />
            ))
          ) : topics.data ? (
            <EmptyState
              under
              title={t("debatesTab.empty")}
              body={t("debatesTab.emptyBody")}
            />
          ) : topics.isError ? (
            <ErrorState
              under
              error={topics.error}
              onRetry={() => void topics.refetch()}
            />
          ) : (
            <View
              style={s.skeleton}
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel={t("debate.loading")}
            >
              {[0, 1, 2].map((row) => (
                <View key={row} style={s.skeletonRow}>
                  <SkeletonBlock width="45%" />
                  <SkeletonBlock width="92%" height={20} />
                  <SkeletonBlock width="60%" />
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

type OwedItem = RouterOutputs["debate"]["inbox"]["owed"][number];

function OwedRow({ item }: { item: OwedItem }) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const name = useAuthorName()(item.request.author);
  const { request, yourPost } = item;
  const context = [yourPost.measureLabel, yourPost.debateQuestion]
    .filter(Boolean)
    .join(" · ");
  return (
    <Pressable
      onPress={() =>
        router.push({
          pathname: "/debate/post/[postId]",
          params: { postId: yourPost.id },
        })
      }
      style={({ pressed }) => [s.waiting, pressed && s.pressed]}
      accessibilityRole="button"
      testID="debates-waiting"
    >
      <Avatar author={request.author} />
      <View style={s.waitingMain}>
        <Text style={s.waitingName} maxFontSizeMultiplier={1.6}>
          {name} {t(VERB_PAST[request.kind])}
        </Text>
        <Text
          style={s.waitingContext}
          numberOfLines={1}
          maxFontSizeMultiplier={1.6}
        >
          {context}
        </Text>
        <Text
          style={s.waitingContext}
          numberOfLines={2}
          maxFontSizeMultiplier={1.6}
        >
          {t("debate.inbox.youSaid", {
            text: request.quote?.text ?? yourPost.excerpt,
          })}
        </Text>
        <Text
          style={s.waitingBody}
          numberOfLines={2}
          maxFontSizeMultiplier={1.6}
        >
          {request.body}
        </Text>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: P.canvas },
  pressed: { opacity: 0.6 },
  action: {
    minWidth: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  how: { paddingHorizontal: 20, paddingTop: 10 },
  howText: {
    ...sf.semibold,
    fontSize: 15,
    lineHeight: 20,
    color: P.inkOnNight,
  },
  intro: {
    ...sf.regular,
    paddingHorizontal: 20,
    paddingTop: 8,
    fontSize: 17,
    lineHeight: 24,
    color: P.quiet,
  },
  section: { paddingHorizontal: 20, paddingTop: 26 },
  heading: {
    ...sf.heavy,
    fontSize: 22,
    letterSpacing: -0.5,
    color: P.inkOnNight,
  },
  waiting: {
    flexDirection: "row",
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.hair,
  },
  waitingMain: { flex: 1, minWidth: 0, gap: 3 },
  waitingName: { color: D.owed, fontSize: 14, fontWeight: "600" },
  waitingContext: { color: D.muted, fontSize: 13, lineHeight: 18 },
  waitingBody: { color: D.text, fontSize: 15, lineHeight: 21 },
  caughtUp: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingTop: 12,
    paddingBottom: 4,
  },
  caughtUpTitle: { color: D.text, fontSize: 15, fontWeight: "600" },
  all: { alignSelf: "flex-start", justifyContent: "center", minHeight: 44 },
  allText: { color: D.accent, fontSize: 15, fontWeight: "600" },
  skeleton: { gap: 26, paddingTop: 18 },
  skeletonRow: { gap: 10 },
});
