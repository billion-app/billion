import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated from "react-native-reanimated";
import { useRouter } from "expo-router";
import { useInfiniteQuery } from "@tanstack/react-query";

import type { AppStringKey } from "~/i18n/app-strings";
import type { RouterOutputs } from "~/utils/api";
import { failWith, refreshDebates } from "~/components/debate/actions";
import {
  D,
  DebateSymbol,
  enterRow,
  exitRow,
  haptic,
  listLayout,
  SYMBOL,
  VERB,
} from "~/components/debate/kit";
import {
  authorOf,
  keptCopy,
  reportSummary,
} from "~/components/debate/model/reports";
import { VERB_PAST } from "~/components/debate/Post";
import { toast } from "~/components/debate/store";
import {
  AgeText,
  Avatar,
  Chip,
  EmptyState,
  ErrorState,
  M,
  NavBar,
  OfflineBanner,
  Pill,
  Skeleton,
  useCrossFade,
} from "~/components/debate/ui";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { trpc, trpcClient } from "~/utils/api";

type Page = RouterOutputs["debate"]["moderationQueue"];
type Item = Page["items"][number];
type Check = NonNullable<Item["check"]>;

const CHECK: Record<Check, AppStringKey> = {
  PRIVATE_INFO: "debate.reports.check.PRIVATE_INFO",
  ABUSIVE: "debate.reports.check.ABUSIVE",
  TOO_MANY_LINKS: "debate.reports.check.TOO_MANY_LINKS",
  REPEATED: "debate.reports.check.REPEATED",
};

/**
 * Reports, for moderators: hidden posts first, each with what people
 * reported, what the automated check reads in it, and Keep or Remove.
 */
export default function ReportsRoute() {
  const { t } = useAppTranslation();
  const queue = useInfiniteQuery(
    trpc.debate.moderationQueue.infiniteQueryOptions(
      { cursor: 0 },
      {
        initialCursor: 0,
        getNextPageParam: (last) => last.nextCursor,
      },
    ),
  );
  const [decided, setDecided] = useState<Set<string>>(new Set());
  const [refreshing, setRefreshing] = useState(false);
  const entering = useCrossFade(!!queue.data);
  const fetched = (queue.data?.pages ?? []).flatMap((page) => page.items);
  const items = fetched.filter((item) => !decided.has(item.post.id));
  // A refetch already leaves out what was decided, so only rows still
  // fetched but decided here come off the server's count.
  const waiting = Math.max(
    0,
    (queue.data?.pages[0]?.total ?? 0) - (fetched.length - items.length),
  );

  const settle = (postId: string) =>
    setDecided((set) => new Set(set).add(postId));

  return (
    <View style={styles.screen}>
      <NavBar
        title={t("debate.reports.title")}
        subtitle={
          queue.data && waiting
            ? t("debate.reports.waiting", { count: waiting })
            : null
        }
      />
      <OfflineBanner />
      {queue.data ? (
        <Animated.View entering={entering} style={{ flex: 1 }}>
          <ScrollView
            contentContainerStyle={{ paddingBottom: 40, flexGrow: 1 }}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                tintColor={D.muted}
                onRefresh={() => {
                  setRefreshing(true);
                  void queue.refetch().finally(() => {
                    setDecided(new Set());
                    setRefreshing(false);
                  });
                }}
              />
            }
          >
            {items.length ? (
              <Text style={styles.how}>{t("debate.reports.how")}</Text>
            ) : null}
            {items.length ? (
              items.map((item) => (
                <Animated.View
                  key={item.post.id}
                  entering={enterRow}
                  exiting={exitRow}
                  layout={listLayout}
                >
                  <ReportItem item={item} onDecided={settle} />
                </Animated.View>
              ))
            ) : (
              <EmptyState
                title={t("debate.reports.empty")}
                body={t("debate.reports.emptyBody")}
              />
            )}
            {queue.hasNextPage ? (
              <View style={styles.more}>
                {queue.isFetchingNextPage ? (
                  <ActivityIndicator color={D.muted} />
                ) : (
                  <Chip
                    label={t("debate.reports.more")}
                    trailingSymbol="chevron.down"
                    onPress={() => void queue.fetchNextPage()}
                  />
                )}
              </View>
            ) : null}
          </ScrollView>
        </Animated.View>
      ) : queue.isError ? (
        <ErrorState error={queue.error} onRetry={() => void queue.refetch()} />
      ) : (
        <Skeleton shape="inbox" />
      )}
    </View>
  );
}

function ReportItem({
  item,
  onDecided,
}: {
  item: Item;
  onDecided: (postId: string) => void;
}) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const [busy, setBusy] = useState<"keep" | "remove" | null>(null);
  const { post, author, debate, reports, check } = item;
  const name = post.official
    ? t("debate.reports.official")
    : (author.name ?? t("debate.deletedAccount"));
  const context = [
    debate.measureNumber
      ? t("debate.question.measureTitle", { number: debate.measureNumber })
      : null,
    debate.question,
  ]
    .filter(Boolean)
    .join(" · ");
  const kind = post.kind as keyof typeof VERB;

  const decide = (outcome: "keep" | "remove", suspend = false) => {
    setBusy(outcome);
    trpcClient.debate.moderate
      .mutate({ postId: post.id, outcome, suspend })
      .then((result) => {
        haptic.commit();
        onDecided(post.id);
        void refreshDebates();
        toast.show({
          message: result.suspended
            ? t("debate.reports.suspended", { name })
            : t(
                outcome === "keep"
                  ? keptCopy(post.held)
                  : "debate.reports.removed",
              ),
        });
      })
      .catch((error: unknown) => failWith(error, t))
      .finally(() => setBusy(null));
  };

  const confirmRemove = () => {
    const canSuspend = !!author.id && !author.suspended;
    Alert.alert(
      t("debate.reports.removeTitle"),
      canSuspend
        ? `${t("debate.reports.removeBody")}\n\n${t("debate.reports.suspendNote", { name })}`
        : t("debate.reports.removeBody"),
      [
        { text: t("debate.compose.cancel"), style: "cancel" },
        {
          text: t("debate.reports.remove"),
          style: "destructive",
          onPress: () => decide("remove"),
        },
        // Suspending stops the author writing anywhere in Trillion; they
        // can still read and delete their account.
        ...(canSuspend
          ? [
              {
                text: t("debate.reports.removeAndSuspend", { name }),
                style: "destructive" as const,
                onPress: () => decide("remove", true),
              },
            ]
          : []),
      ],
    );
  };

  return (
    <View style={styles.item}>
      <Avatar
        author={authorOf(author, post.official, t("debate.reports.official"))}
      />
      <View style={styles.main}>
        <View style={styles.headRow}>
          <Text style={styles.name} numberOfLines={1}>
            {name}
            {kind in VERB && kind !== "argument" ? (
              <Text style={[styles.verb, { color: VERB[kind].color }]}>
                {"  "}
                {t(VERB_PAST[kind])}
              </Text>
            ) : null}
          </Text>
          {post.held ? (
            <View style={styles.held}>
              <Text style={styles.heldText}>{t("debate.reports.held")}</Text>
            </View>
          ) : null}
          <View style={{ marginLeft: "auto" }}>
            <AgeText when={post.createdAt} />
          </View>
        </View>
        <Pressable
          onPress={() =>
            router.push({
              pathname: "/debate/post/[postId]",
              params: { postId: post.id },
            })
          }
          accessibilityRole="link"
          accessibilityLabel={t("debate.reports.open")}
        >
          <Text style={styles.context} numberOfLines={2}>
            {context} ›
          </Text>
        </Pressable>
        {post.replyingTo ? (
          <View style={styles.said}>
            <Text style={styles.saidText} numberOfLines={3}>
              {t("debate.reports.replyingTo", { text: post.replyingTo })}
            </Text>
          </View>
        ) : null}
        <Text style={styles.body}>{post.body}</Text>

        <View style={styles.facts}>
          <Fact
            symbol="flag.fill"
            color={D.owed}
            text={reportSummary(reports.count, reports.reasons, t)}
          />
          {reports.notes.map((note) => (
            <Text key={note} style={styles.note} numberOfLines={3}>
              “{note}”
            </Text>
          ))}
          <Fact
            symbol={check ? SYMBOL.error : "checkmark.shield"}
            color={check ? D.danger : D.muted}
            text={t(check ? CHECK[check] : "debate.reports.checkClear")}
          />
          {author.suspended ? (
            <Fact
              symbol="hand.raised.fill"
              color={D.danger}
              text={t("debate.reports.authorSuspended")}
            />
          ) : null}
          {author.priorRemovals ? (
            <Fact
              symbol="clock.arrow.circlepath"
              color={D.owed}
              text={t("debate.reports.priorRemovals", {
                count: author.priorRemovals,
              })}
            />
          ) : null}
        </View>

        <View style={styles.foot}>
          <Pill
            label={t("debate.reports.keep")}
            symbol={busy === "keep" ? undefined : SYMBOL.check}
            symbolNode={
              busy === "keep" ? (
                <ActivityIndicator size="small" color={D.text} />
              ) : undefined
            }
            disabled={!!busy}
            onPress={() => decide("keep")}
          />
          {post.official ? null : (
            <Pill
              label={t("debate.reports.remove")}
              symbol={busy === "remove" ? undefined : "trash"}
              symbolNode={
                busy === "remove" ? (
                  <ActivityIndicator size="small" color={D.text} />
                ) : undefined
              }
              disabled={!!busy}
              onPress={confirmRemove}
            />
          )}
        </View>
      </View>
    </View>
  );
}

function Fact({
  symbol,
  color,
  text,
}: {
  symbol: Parameters<typeof DebateSymbol>[0]["name"];
  color: string;
  text: string;
}) {
  return (
    <View style={styles.fact}>
      <DebateSymbol name={symbol} size={12} color={color} weight="semibold" />
      <Text style={styles.factText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: D.bg },
  how: {
    color: D.muted,
    fontSize: 13,
    lineHeight: 18,
    paddingHorizontal: M,
    paddingTop: 12,
    paddingBottom: 4,
  },
  item: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: M,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.hair,
  },
  main: { flex: 1, minWidth: 0 },
  headRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  name: { flexShrink: 1, color: D.name, fontSize: 15, fontWeight: "600" },
  verb: { fontSize: 13, fontWeight: "500" },
  held: {
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    backgroundColor: "rgba(255,159,10,0.16)",
  },
  heldText: { color: D.owed, fontSize: 12, fontWeight: "600" },
  context: { color: D.muted, fontSize: 13, marginTop: 2 },
  said: {
    marginTop: 8,
    borderLeftWidth: 2,
    borderLeftColor: "#48484A",
    paddingLeft: 10,
  },
  saidText: { color: D.muted, fontSize: 14, lineHeight: 20 },
  body: { color: D.text, fontSize: 15, lineHeight: 21, marginTop: 8 },
  facts: {
    marginTop: 12,
    padding: 12,
    gap: 8,
    borderRadius: 12,
    backgroundColor: D.card,
  },
  fact: { flexDirection: "row", alignItems: "center", gap: 8 },
  factText: { flex: 1, color: D.secondary, fontSize: 13, lineHeight: 18 },
  note: {
    color: D.muted,
    fontSize: 13,
    lineHeight: 18,
    fontStyle: "italic",
    paddingLeft: 20,
  },
  foot: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
  more: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 64,
    paddingVertical: 16,
  },
});
