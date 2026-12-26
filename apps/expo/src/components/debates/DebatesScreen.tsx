/**
 * Trillion, laid out like Threads: a feed of questions, Activity and the
 * reader's profile, switched from a bottom bar, with a drawer and a sheet for
 * starting a post.
 */
import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native";
import { useCallback, useRef, useState } from "react";
import {
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect, useRouter, useScrollToTop } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import type { Feed } from "./SideMenu";
import type { DebateTopic } from "./TopicRow";
import type { Reason, Signal } from "~/utils/feed-rank";
import { useRequireSignIn } from "~/components/account/SignInRequest";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { useFeedDwell } from "~/hooks/useFeedDwell";
import {
  readSignals,
  recordSignal,
  resetSignals,
} from "~/hooks/useFeedSignals";
import { forgetMyArguments } from "~/hooks/useMyArguments";
import { useSavedDebates } from "~/hooks/useSavedDebates";
import { useTrillionIntro } from "~/hooks/useTrillionIntro";
import { trpc } from "~/utils/api";
import { holdSeen, rankFeed } from "~/utils/feed-rank";
import { Glyph } from "../debate/glyphs";
import { D, haptic, SkeletonBlock } from "../debate/kit";
import { EmptyState, ErrorState } from "../debate/ui";
import { measureSubject, plainTitle } from "../debate/useMeasureSubject";
import { ActivityPage } from "./ActivityPage";
import { MyFace } from "./kit";
import { ProfilePage } from "./ProfilePage";
import { Drawer } from "./SideMenu";
import { openTopic, TopicRow } from "./TopicRow";
import { TRILLION_BAR_CLEARANCE, TrillionBar } from "./TrillionBar";
import { TrillionBrand } from "./TrillionBrand";
import { TrillionIntroGate } from "./TrillionIntroGate";

type Page = "home" | "activity" | "you";

/** How far down, in points, the feed is pulled before it reloads. */
const PULL_TO_RELOAD = 90;

export function DebatesScreen() {
  const { t } = useAppTranslation();
  const [page, setPage] = useState<Page>("home");
  const [feed, setFeed] = useState<Feed>("all");
  const [query, setQuery] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [replay, setReplay] = useState(false);
  const [intro, finishIntro] = useTrillionIntro();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const requireSignIn = useRequireSignIn();
  const scroll = useRef<ScrollView>(null);
  const list =
    useRef<FlatList<{ topic: DebateTopic; reason: Reason | null }>>(null);
  useScrollToTop(page === "home" ? list : scroll);

  const viewer = useQuery(trpc.debate.viewer.queryOptions());
  const me = viewer.data?.signedIn ? viewer.data : null;
  const topics = useQuery(trpc.debate.topics.queryOptions());

  const { refetch: refetchViewer } = viewer;
  const { refetch: refetchTopics } = topics;
  const refresh = useCallback(
    () => Promise.all([refetchViewer(), refetchTopics()]),
    [refetchTopics, refetchViewer],
  );
  // The order is settled on arrival and on refresh, never under a finger.
  const [learned, setLearned] = useState<{
    signals: readonly Signal[];
    at: number;
    /** Questions already scrolled to, which keep their places. */
    seen: readonly string[];
  }>({ signals: [], at: 0, seen: [] });
  const relearn = useCallback(
    () =>
      readSignals().then((signals) =>
        setLearned({ signals: [...signals], at: Date.now(), seen: [] }),
      ),
    [],
  );
  useFocusEffect(
    useCallback(() => {
      void refresh();
      void relearn();
    }, [refresh, relearn]),
  );
  const [refreshing, setRefreshing] = useState(false);
  const pull = useSharedValue(0);
  const dragging = useRef(false);

  const signIn = (reason: "debate.signIn.inbox" | "debatesTab.signInProfile") =>
    requireSignIn(t(reason), () => void refetchViewer());

  const go = (next: Page) => {
    setPage(next);
    scroll.current?.scrollTo({ y: 0, animated: false });
    list.current?.scrollToOffset({ offset: 0, animated: false });
  };

  const compose = () =>
    requireSignIn(t("debate.signIn.argue"), () =>
      router.push({
        pathname: "/debate/compose",
        params: { mode: "argument" },
      }),
    );

  const [saved, toggleSaved] = useSavedDebates();
  const needle = query?.trim().toLocaleLowerCase() ?? "";
  const filtered = (topics.data ?? []).filter(
    (topic) =>
      (feed === "all" ||
        (feed === "saved"
          ? saved.has(topic.key)
          : topic.source.kind === feed)) &&
      (!needle ||
        `${topic.question} ${topic.source.number}`
          .toLocaleLowerCase()
          .includes(needle)),
  );

  const guide = useQuery(trpc.civic.getCaliforniaGuide.queryOptions());
  const subjectOf = (topic: DebateTopic) =>
    measureSubject(
      guide.data?.measures.find(
        (m) =>
          topic.source.kind === "measure" &&
          String(m.number) === topic.source.number,
      ),
      topic.question,
    );
  const byKey = new Map(filtered.map((topic) => [topic.key, topic]));
  const ranked =
    feed === "all" && !needle
      ? rankFeed(
          filtered.map((topic) => ({
            key: topic.key,
            debateId: topic.open.kind === "debate" ? topic.open.id : undefined,
            subject: subjectOf(topic),
            lastActivityAt: topic.lastActivityAt
              ? new Date(topic.lastActivityAt).getTime()
              : null,
          })),
          learned.signals,
          learned.at,
        )
      : filtered.map(({ key }) => ({ key, reason: null }));
  const shown = holdSeen(ranked, learned.seen).flatMap(({ key, reason }) => {
    const topic = byKey.get(key);
    return topic ? [{ topic, reason }] : [];
  });
  /** Learns from what just went by and reorders what is still to come. */
  const adapt = (furthest: number) => {
    const seen = shown.slice(0, furthest + 2).map(({ topic }) => topic.key);
    void readSignals().then((signals) =>
      setLearned({ signals: [...signals], at: Date.now(), seen }),
    );
  };
  const dwell = useFeedDwell((key) => {
    const topic = byKey.get(key);
    return topic ? subjectOf(topic) : null;
  }, adapt);
  const write = (debateId: string) =>
    requireSignIn(t("debate.signIn.argue"), () =>
      router.push({
        pathname: "/debate/compose",
        params: { mode: "argument", debateId },
      }),
    );

  const owed = me?.owedCount ?? 0;
  const feeds = [
    { id: "all", label: t("debatesTab.all"), glyph: "all" },
    { id: "measure", label: t("debatesTab.ballotFeed"), glyph: "checked" },
    { id: "bill", label: t("debatesTab.bills"), glyph: "read" },
    { id: "saved", label: t("debatesTab.saved"), glyph: "bookmark" },
  ] as const;

  const bottom = {
    paddingBottom: TRILLION_BAR_CLEARANCE + insets.bottom,
  };
  const reload = () => {
    setRefreshing(true);
    // Held long enough for the ink to be seen.
    const seen = new Promise((done) => setTimeout(done, 1200));
    void Promise.all([refresh(), relearn(), seen]).finally(() =>
      setRefreshing(false),
    );
  };
  /**
   * iOS can be pulled past the top, so the logo is the spinner there. Android
   * cannot, and keeps its own control beside the filling logo.
   */
  const pulling =
    Platform.OS === "ios"
      ? {
          scrollEventThrottle: 16,
          onScrollBeginDrag: () => {
            dragging.current = true;
          },
          onScrollEndDrag: () => {
            dragging.current = false;
          },
          onScroll: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
            const reach = -e.nativeEvent.contentOffset.y / PULL_TO_RELOAD;
            pull.value = Math.max(0, Math.min(1, reach));
            if (reach >= 1 && dragging.current && !refreshing) {
              dragging.current = false;
              haptic.tap();
              reload();
            }
          },
        }
      : {
          refreshControl: (
            <RefreshControl refreshing={refreshing} onRefresh={reload} />
          ),
        };

  // The menu ranks and searches every question, whichever feed is showing.
  const all = topics.data ?? [];
  const questions = rankFeed(
    all.map((topic) => ({
      key: topic.key,
      debateId: topic.open.kind === "debate" ? topic.open.id : undefined,
      subject: subjectOf(topic),
      lastActivityAt: topic.lastActivityAt
        ? new Date(topic.lastActivityAt).getTime()
        : null,
    })),
    learned.signals,
    learned.at,
  ).flatMap(({ key }) => {
    const topic = all.find((entry) => entry.key === key);
    if (!topic) return [];
    const measure = topic.source.kind === "measure";
    const record = measure
      ? guide.data?.measures.find(
          (m) => String(m.number) === topic.source.number,
        )
      : undefined;
    return [
      {
        id: key,
        label: measure
          ? t("debatesTab.prop", { number: topic.source.number })
          : topic.source.number,
        detail: record
          ? plainTitle(record.displayTitle ?? record.title)
          : topic.question,
        subject: subjectOf(topic),
        // Voter guide arguments alone are not people talking.
        takes: topic.lastActivityAt
          ? {
              label: t("debate.posts", {
                count: topic.argumentCount + topic.replyCount,
              }),
              people: topic.people,
            }
          : undefined,
        saved: saved.has(key),
        onSave: () => {
          haptic.tap();
          if (!saved.has(key))
            recordSignal({ kind: "save", key, subject: subjectOf(topic) });
          void toggleSaved(key);
        },
        onPress: () => {
          recordSignal({ kind: "open", key, subject: subjectOf(topic) });
          openTopic(router, topic);
        },
      },
    ];
  });
  const counted = (id: Feed) =>
    all.filter((topic) =>
      id === "saved" ? saved.has(topic.key) : topic.source.kind === id,
    ).length;

  return (
    <Drawer
      open={menu}
      onClose={() => setMenu(false)}
      menu={{
        questions,
        waiting:
          owed > 0
            ? {
                label: t("debatesTab.waiting", { count: owed }),
                onPress: () => go("activity"),
              }
            : undefined,
        feeds: [
          ...feeds
            .filter((entry) => entry.id !== "all")
            .map((entry) => ({
              ...entry,
              on: feed === entry.id,
              count: counted(entry.id),
              onPress: () => {
                setFeed(entry.id);
                go("home");
              },
            })),
          {
            id: "leave",
            label: t("debatesTab.backToBillion"),
            glyph: "back",
            onPress: () =>
              router.canGoBack() ? router.back() : router.replace("/"),
          },
        ],
        more: [
          {
            id: "reset",
            label: t("debatesTab.resetFeed"),
            glyph: "toss",
            onPress: () =>
              void Promise.all([resetSignals(), forgetMyArguments()]).then(
                relearn,
              ),
          },
          {
            id: "how",
            label: t("debatesTab.howItWorks"),
            glyph: "reply",
            onPress: () => setReplay(true),
          },
        ],
      }}
    >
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
              <TrillionBrand pull={pull} loading={refreshing} />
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
      {page === "home" ? (
        <FlatList
          ref={list}
          data={shown}
          keyExtractor={(row) => row.topic.key}
          renderItem={({ item }) => (
            <TopicRow topic={item.topic} reason={item.reason} onWrite={write} />
          )}
          showsVerticalScrollIndicator={false}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={bottom}
          {...pulling}
          {...dwell}
          ListHeaderComponent={
            query === null ? (
              <Pressable
                onPress={compose}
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
            ) : null
          }
          ListEmptyComponent={
            topics.data ? (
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
            )
          }
        />
      ) : (
        <ScrollView
          ref={scroll}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={bottom}
          {...pulling}
        >
          {page === "activity" ? (
            <ActivityPage
              me={me}
              onSignIn={() => signIn("debate.signIn.inbox")}
            />
          ) : (
            <ProfilePage
              me={me}
              onSignIn={() => signIn("debatesTab.signInProfile")}
            />
          )}
        </ScrollView>
      )}
      <TrillionBar
        items={[
          {
            id: "home",
            label: t("debatesTab.home"),
            glyph: "home",
            on: page === "home",
            onPress: () => go("home"),
          },
          {
            id: "new",
            label: t("debatesTab.newPost"),
            glyph: "plus",
            onPress: compose,
          },
          {
            id: "activity",
            label: t("debatesTab.activity"),
            glyph: "heart",
            on: page === "activity",
            dot: owed > 0,
            onPress: () => go("activity"),
          },
          {
            id: "you",
            label: t("debatesTab.you"),
            glyph: "person",
            on: page === "you",
            onPress: () => go("you"),
          },
        ]}
      />
      {intro || replay ? (
        <TrillionIntroGate
          questions={questions}
          onDone={() => {
            void relearn();
            finishIntro();
            setReplay(false);
          }}
        />
      ) : null}
    </Drawer>
  );
}

const s = StyleSheet.create({
  pressed: { opacity: 0.6 },
  action: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 8 },
  brand: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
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
    paddingVertical: 20,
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
