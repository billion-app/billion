/**
 * Trillion, laid out like Threads: a feed of questions, Activity and the
 * reader's profile, switched from a bottom bar, with a drawer and a sheet for
 * starting a post.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect, useRouter, useScrollToTop } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import type { Feed } from "./SideMenu";
import type { DebateTopic } from "./TopicRow";
import { useRequireSignIn } from "~/components/account/SignInRequest";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { expandTabBar } from "~/hooks/useTabBarMinimize";
import { useTrillionIntro } from "~/hooks/useTrillionIntro";
import { trpc } from "~/utils/api";
import {
  BarCircle,
  BarTabs,
  DEBATE_BAR_CLEARANCE,
  DebateBar,
} from "../debate/DebateBar";
import { Glyph } from "../debate/glyphs";
import { D, SkeletonBlock } from "../debate/kit";
import { EmptyState, ErrorState } from "../debate/ui";
import { ActivityPage } from "./ActivityPage";
import { MyFace } from "./kit";
import { NewPostSheet } from "./NewPostSheet";
import { ProfilePage } from "./ProfilePage";
import { SideMenu } from "./SideMenu";
import { TopicRow } from "./TopicRow";
import { TrillionIntroGate } from "./TrillionIntroGate";

type Page = "home" | "activity" | "you";

export function DebatesScreen() {
  const { t } = useAppTranslation();
  const [page, setPage] = useState<Page>("home");
  const [feed, setFeed] = useState<Feed>("all");
  const [query, setQuery] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [composing, setComposing] = useState(false);
  const [replay, setReplay] = useState(false);
  const [intro, finishIntro] = useTrillionIntro();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const requireSignIn = useRequireSignIn();
  const scroll = useRef<ScrollView>(null);
  useScrollToTop(scroll);
  // The bar shares its shrunken state with the home tabs; start whole.
  useEffect(() => expandTabBar(), []);

  const viewer = useQuery(trpc.debate.viewer.queryOptions());
  const me = viewer.data?.signedIn ? viewer.data : null;
  const topics = useQuery(trpc.debate.topics.queryOptions());

  const { refetch: refetchViewer } = viewer;
  const { refetch: refetchTopics } = topics;
  const refresh = useCallback(
    () => Promise.all([refetchViewer(), refetchTopics()]),
    [refetchTopics, refetchViewer],
  );
  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );
  const [refreshing, setRefreshing] = useState(false);

  const signIn = (reason: "debate.signIn.inbox" | "debatesTab.signInProfile") =>
    requireSignIn(t(reason), () => void refetchViewer());

  const go = (next: Page) => {
    setPage(next);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };

  const open = (topic: DebateTopic) => {
    setComposing(false);
    const to = topic.open;
    if (to.kind === "debate")
      router.push({ pathname: "/debate/[id]", params: { id: to.id } });
    else
      router.push({
        pathname: "/debate/measure/[number]/[cruxId]",
        params: {
          number: to.number,
          cruxId: to.cruxId,
          electionDate: to.electionDate,
        },
      });
  };

  const needle = query?.trim().toLocaleLowerCase() ?? "";
  const shown = (topics.data ?? []).filter(
    (topic) =>
      (feed === "all" || topic.source.kind === feed) &&
      (!needle ||
        `${topic.question} ${topic.source.number}`
          .toLocaleLowerCase()
          .includes(needle)),
  );

  const owed = me?.owedCount ?? 0;
  const feeds = [
    { id: "all", label: t("debatesTab.all"), glyph: "all" },
    { id: "measure", label: t("debatesTab.ballotFeed"), glyph: "poll" },
    { id: "bill", label: t("debatesTab.bills"), glyph: "quote" },
  ] as const;

  return (
    <View style={s.screen}>
      <View style={{ paddingTop: insets.top }}>
        {page === "home" ? (
          <View style={s.header}>
            <Pressable
              onPress={() => setMenu(true)}
              style={({ pressed }) => [s.action, pressed && s.pressed]}
              accessibilityRole="button"
              accessibilityLabel={t("debatesTab.menu")}
              testID="debates-menu"
            >
              <Glyph name="menu" size={26} color={D.text} />
            </Pressable>
            <View style={s.brand}>
              <Text
                style={s.wordmark}
                accessibilityRole="header"
                maxFontSizeMultiplier={1.3}
              >
                Trillion
              </Text>
            </View>
            <Pressable
              onPress={() => setQuery(query === null ? "" : null)}
              style={({ pressed }) => [s.action, pressed && s.pressed]}
              accessibilityRole="button"
              accessibilityLabel={t("debatesTab.search")}
              testID="debates-search"
            >
              <Glyph
                name={query === null ? "search" : "close"}
                size={24}
                color={D.text}
              />
            </Pressable>
          </View>
        ) : null}
        {page === "home" && query !== null ? (
          <TextInput
            autoFocus
            value={query}
            onChangeText={setQuery}
            placeholder={t("debatesTab.search")}
            placeholderTextColor={D.muted}
            style={s.search}
            returnKeyType="search"
            accessibilityLabel={t("debatesTab.search")}
          />
        ) : null}
      </View>
      <ScrollView
        ref={scroll}
        showsVerticalScrollIndicator={false}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingBottom: DEBATE_BAR_CLEARANCE + insets.bottom,
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={D.muted}
            onRefresh={() => {
              setRefreshing(true);
              void refresh().finally(() => setRefreshing(false));
            }}
          />
        }
      >
        {page === "activity" ? (
          <ActivityPage
            me={me}
            onSignIn={() => signIn("debate.signIn.inbox")}
          />
        ) : page === "you" ? (
          <ProfilePage
            me={me}
            onSignIn={() => signIn("debatesTab.signInProfile")}
          />
        ) : (
          <>
            {query === null ? (
              <Pressable
                onPress={() => setComposing(true)}
                style={({ pressed }) => [s.prompt, pressed && s.pressed]}
                accessibilityRole="button"
                testID="debates-prompt"
              >
                <MyFace me={me} size={36} />
                <View>
                  <Text style={s.promptName}>
                    {me?.name ?? t("debatesTab.guest")}
                  </Text>
                  <Text style={s.promptText}>{t("debatesTab.prompt")}</Text>
                </View>
              </Pressable>
            ) : null}
            {shown.length ? (
              shown.map((topic) => <TopicRow key={topic.key} topic={topic} />)
            ) : topics.data ? (
              <EmptyState
                under
                title={t(needle ? "debatesTab.noResults" : "debatesTab.empty")}
                body={needle ? "" : t("debatesTab.emptyBody")}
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
          </>
        )}
      </ScrollView>
      <DebateBar
        end={
          <BarCircle
            glyph="plus"
            label={t("debatesTab.newPost")}
            onPress={() => setComposing(true)}
            testID="debates-new"
          />
        }
      >
        <BarTabs
          current={page}
          onChange={go}
          tabs={[
            { id: "home", label: t("debatesTab.home"), glyph: "home" },
            {
              id: "activity",
              label: owed
                ? `${t("debatesTab.activity")} ${owed}`
                : t("debatesTab.activity"),
              glyph: "heart",
            },
            { id: "you", label: t("debatesTab.you"), glyph: "person" },
          ]}
        />
      </DebateBar>
      {menu ? (
        <SideMenu
          onClose={() => setMenu(false)}
          sections={[
            {
              title: t("debatesTab.questions"),
              entries: feeds.map((entry) => ({
                ...entry,
                on: feed === entry.id,
                onPress: () => setFeed(entry.id),
              })),
            },
            {
              title: t("debatesTab.other"),
              entries: [
                {
                  id: "how",
                  label: t("debatesTab.howItWorks"),
                  glyph: "reply",
                  onPress: () => setReplay(true),
                },
                {
                  id: "leave",
                  label: t("debatesTab.backToBillion"),
                  glyph: "back",
                  onPress: () =>
                    router.canGoBack() ? router.back() : router.replace("/"),
                },
              ],
            },
          ]}
        />
      ) : null}
      {composing ? (
        <NewPostSheet
          me={me}
          topics={topics.data ?? []}
          onPick={open}
          onClose={() => setComposing(false)}
        />
      ) : null}
      {intro || replay ? (
        <TrillionIntroGate
          onDone={() => {
            finishIntro();
            setReplay(false);
          }}
        />
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: D.bg },
  pressed: { opacity: 0.6 },
  action: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 8 },
  brand: { flex: 1, alignItems: "center" },
  wordmark: {
    color: D.text,
    fontSize: 24,
    fontWeight: "800",
    fontStyle: "italic",
    letterSpacing: -0.8,
  },
  search: {
    marginHorizontal: 16,
    marginVertical: 8,
    minHeight: 40,
    borderRadius: 12,
    paddingHorizontal: 14,
    backgroundColor: D.card,
    color: D.text,
    fontSize: 16,
  },
  prompt: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.hair,
  },
  promptName: {
    color: D.name,
    fontSize: 15,
    fontWeight: "600",
    lineHeight: 21,
  },
  promptText: { color: D.muted, fontSize: 15, lineHeight: 21 },
  skeleton: { gap: 26, padding: 16 },
  skeletonRow: { gap: 10 },
});
