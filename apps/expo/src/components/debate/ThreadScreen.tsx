import type { ReactNode } from "react";
import type { FlatList } from "react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { RefreshControl, StyleSheet, View } from "react-native";
import Animated, { FadeInDown, ReduceMotion } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import type { ResponseVerb } from "@acme/validators";

import type { ThreadItem } from "./model/quiet";
import type { Reply, WordsFlash } from "./Post";
import type { BarTarget } from "./VerbBar";
import { personName } from "~/components/skills-check/navigation";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { trpc } from "~/utils/api";
import { useWriteGate } from "./actions";
import { D, DURATION, EASE_OUT, enterRow, listLayout } from "./kit";
import { threadItems } from "./model/quiet";
import { quietLines, threadRows } from "./model/thread";
import { OthersHeader, ReplyRow, WaitingHeader } from "./Post";
import { DebateNavActions } from "./QuestionScreen";
import { usePendingResolutions } from "./store";
import {
  Avatar,
  EmptyState,
  ErrorState,
  NavBar,
  OfflineBanner,
  Skeleton,
  styles as ui,
  useArrivals,
  useAuthorName,
  useCrossFade,
} from "./ui";
import { VerbBar } from "./VerbBar";

export interface ThreadData {
  debateId: string;
  rootId: string;
  /** The viewer wrote the thread's own post. */
  rootIsYours: boolean;
  /** The person who wrote the thread's own post, if a person did. */
  rootAuthor?: string;
  /** Text responses to the thread's own target quote: the post or the step. */
  rootStepId: string | null;
  replies: Reply[];
}

const barIn = FadeInDown.duration(DURATION.enter)
  .easing(EASE_OUT)
  .reduceMotion(ReduceMotion.System);

export function ThreadScreen({
  title,
  subtitle,
  data,
  error,
  onRetry,
  onRefresh,
  header,
  defaultTarget,
  respondable,
  emptyTitle,
  emptyBody,
}: {
  title: string;
  subtitle: string | null;
  data: ThreadData | undefined;
  error: unknown;
  onRetry: () => void;
  onRefresh: () => Promise<unknown>;
  /** The post or step; gets the words the newest reply quoted from it. */
  header: (flash: WordsFlash | null) => ReactNode;
  defaultTarget: BarTarget | null;
  /** The thread's own post can take responses from this viewer. */
  respondable: boolean;
  emptyTitle: string;
  emptyBody: string;
}) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const gate = useWriteGate();
  const authorName = useAuthorName();
  const viewer = useQuery(trpc.debate.viewer.queryOptions()).data;
  const pending = usePendingResolutions();
  const list = useRef<FlatList<ThreadItem<Reply>>>(null);
  const [aimed, setAimed] = useState<Reply | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const entering = useCrossFade(!!data);

  const replies = data?.replies;
  const items = useMemo(
    () =>
      data
        ? threadItems<Reply>(
            threadRows(data.replies, data.rootId),
            (r) => r.owedByYou && !pending.has(r.id),
          )
        : [],
    [data, pending],
  );
  const arrivals = useArrivals(replies?.map((r) => r.id));
  const newest = arrivals.latest
    ? replies?.find((r) => r.id === arrivals.latest)
    : undefined;
  const flashFor = (postId: string): WordsFlash | null =>
    newest?.quote && newest.target.postId === postId
      ? { start: newest.quote.start, end: newest.quote.end, key: newest.id }
      : null;

  useEffect(() => {
    if (newest?.author.kind !== "person" || !newest.author.isYou) return;
    const index = items.findIndex(
      (item) => item.type === "row" && item.row.reply.id === newest.id,
    );
    if (index >= 0)
      list.current?.scrollToIndex({ index, viewPosition: 0.3, animated: true });
  }, [newest, items]);

  const yours = useMemo(() => {
    const set = new Set<string>();
    if (data?.rootIsYours) set.add(data.rootId);
    for (const r of data?.replies ?? [])
      if (r.author.kind === "person" && r.author.isYou) set.add(r.id);
    return set;
  }, [data]);

  const resolutionOf = (r: Reply) => pending.get(r.id) ?? r.resolution;

  const target: BarTarget | null = aimed
    ? {
        key: aimed.id,
        name: t("debate.bar.reply", { name: authorName(aimed.author) }),
        mini: <Avatar author={aimed.author} size={22} />,
        retargeted: true,
      }
    : respondable
      ? defaultTarget
      : null;

  const respond = (verb: ResponseVerb) => {
    if (!data) return;
    const params = aimed
      ? { targetPostId: aimed.id }
      : {
          targetPostId: data.rootId,
          ...(data.rootStepId ? { targetStepId: data.rootStepId } : {}),
        };
    gate(
      verb,
      () =>
        router.push({
          pathname: "/debate/compose",
          params: {
            mode: "response",
            debateId: data.debateId,
            verb,
            ...params,
          },
        }),
      aimed ? personName(aimed.author) : data.rootAuthor,
    );
  };

  return (
    <View style={styles.screen}>
      <NavBar
        title={title}
        subtitle={subtitle}
        right={<DebateNavActions debateId={data?.debateId ?? null} />}
      />
      <OfflineBanner />
      {data ? (
        <Animated.View entering={entering} style={styles.fill}>
          <Animated.FlatList
            ref={list}
            data={items}
            keyExtractor={(item) =>
              item.type === "row" ? item.row.reply.id : item.type
            }
            itemLayoutAnimation={listLayout}
            contentContainerStyle={{ paddingBottom: 24, flexGrow: 1 }}
            onScrollToIndexFailed={({ averageItemLength, index }) =>
              list.current?.scrollToOffset({
                offset: averageItemLength * index,
                animated: true,
              })
            }
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                tintColor={D.muted}
                onRefresh={() => {
                  setRefreshing(true);
                  void onRefresh().finally(() => setRefreshing(false));
                }}
              />
            }
            ListHeaderComponent={
              <View>
                {header(flashFor(data.rootId))}
                <View style={ui.hair} />
              </View>
            }
            ListEmptyComponent={
              <EmptyState title={emptyTitle} body={emptyBody} under />
            }
            renderItem={({ item, index }) => {
              if (item.type === "waiting")
                return <WaitingHeader count={item.count} />;
              if (item.type === "others") return <OthersHeader />;
              const { reply, depth, answers } = item.row;
              return (
                <Animated.View
                  entering={arrivals.isNew(reply.id) ? enterRow : undefined}
                >
                  {/* The list header ends with a line already, and the
                      waiting header sits directly above its first reply. */}
                  {depth === 0 &&
                  index > 0 &&
                  items[index - 1]?.type === "row" ? (
                    <View style={ui.hair} />
                  ) : null}
                  <ReplyRow
                    reply={reply}
                    depth={depth}
                    answers={answers}
                    debateId={data.debateId}
                    targeted={aimed?.id === reply.id}
                    onRespond={(target) =>
                      setAimed((current) =>
                        current?.id === target.id ? null : target,
                      )
                    }
                    quietLines={quietLines(
                      reply.id,
                      data.replies,
                      resolutionOf,
                    )}
                    flash={flashFor(reply.id)}
                    targetIsYours={yours.has(reply.target.postId)}
                  />
                </Animated.View>
              );
            }}
          />
          {target ? (
            // A line cut by the verb bar softens into it instead of slicing.
            <LinearGradient
              pointerEvents="none"
              colors={["rgba(0,0,0,0)", D.bg]}
              style={styles.barFade}
            />
          ) : null}
        </Animated.View>
      ) : error ? (
        <ErrorState error={error} onRetry={onRetry} />
      ) : (
        <View style={{ flex: 1 }}>
          <Skeleton shape="thread" />
        </View>
      )}
      {target ? (
        <Animated.View entering={barIn}>
          <VerbBar
            target={target}
            onClear={() => setAimed(null)}
            onVerb={respond}
            locked={!!viewer?.signedIn && !viewer.checkPassedAt}
            askProofLeft={viewer?.signedIn ? viewer.askProofLeft : null}
          />
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: D.bg },
  fill: { flex: 1 },
  barFade: { position: "absolute", left: 0, right: 0, bottom: 0, height: 28 },
});
