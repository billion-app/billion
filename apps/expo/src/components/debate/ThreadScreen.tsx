import type { ReactNode } from "react";
import type { FlatList } from "react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import type { ResponseVerb } from "@acme/validators";

import type { ThreadItem } from "./model/quiet";
import type { Reply, WordsFlash } from "./Post";
import type { ReplyTarget } from "./ReplySheet";
import { ArrivalBanner } from "~/components/onboarding/ArrivalBanner";
import { personName } from "~/components/skills-check/navigation";
import { Glass } from "~/components/ui/Glass";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { expandTabBar, useTabBarScroll } from "~/hooks/useTabBarMinimize";
import { trpc } from "~/utils/api";
import { useWriteGate } from "./actions";
import { DEBATE_BAR_CLEARANCE, DebateBar } from "./DebateBar";
import { Glyph } from "./glyphs";
import { D, enterRow, listLayout } from "./kit";
import { Mascot } from "./Mascot";
import { threadItems } from "./model/quiet";
import { threadRows } from "./model/thread";
import { OthersHeader, ReplyRow, WaitingHeader } from "./Post";
import { DebateNavActions } from "./QuestionScreen";
import { ReplySheet } from "./ReplySheet";
import {
  EmptyState,
  ErrorState,
  OfflineBanner,
  Skeleton,
  useArrivals,
  useAuthorName,
  useCrossFade,
} from "./ui";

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

/** What the bottom field does: answer the post, or nothing. */
export type ThreadField = { root: ReplyTarget } | null;

export function ThreadScreen({
  title,
  subtitle,
  data,
  error,
  onRetry,
  onRefresh,
  header,
  field,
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
  /** The thread's own post, when this viewer can answer it from the field. */
  field: ThreadField;
  emptyTitle: string;
  emptyBody: string;
}) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const gate = useWriteGate();
  const authorName = useAuthorName();
  const viewer = useQuery(trpc.debate.viewer.queryOptions()).data;
  const list = useRef<FlatList<ThreadItem<Reply>>>(null);
  const [answering, setAnswering] = useState<ReplyTarget | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [subtitleFits, setSubtitleFits] = useState(true);
  const barScroll = useTabBarScroll();
  const entering = useCrossFade(!!data);
  useEffect(() => {
    expandTabBar();
    return expandTabBar;
  }, []);

  const replies = data?.replies;
  const items = useMemo(
    () =>
      data
        ? threadItems<Reply>(
            threadRows(data.replies, data.rootId),
            (r) => !!r.owedByYou,
          )
        : [],
    [data],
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

  // Nobody answers their own post, so on yours the field backs it up the one
  // way our rules allow: proof for the oldest request still waiting on you.
  const proofAsk = data?.rootIsYours
    ? data.replies.find(
        (r) =>
          r.owedByYou &&
          r.kind === "ask_proof" &&
          r.target.postId === data.rootId,
      )
    : undefined;
  const backUp = () => {
    if (!data || !proofAsk) return;
    gate("proof", () =>
      router.push({
        pathname: "/debate/compose",
        params: {
          mode: "proof",
          debateId: data.debateId,
          targetPostId: proofAsk.id,
        },
      }),
    );
  };

  const respond = (target: ReplyTarget, verb: ResponseVerb) => {
    if (!data) return;
    const onRoot = target.id === data.rootId;
    const params = onRoot
      ? {
          targetPostId: data.rootId,
          ...(data.rootStepId ? { targetStepId: data.rootStepId } : {}),
        }
      : { targetPostId: target.id };
    setAnswering(null);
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
      target.author.kind === "person" ? personName(target.author) : undefined,
    );
  };

  return (
    <View style={styles.screen}>
      <View style={[styles.crumbBar, { paddingTop: insets.top }]}>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.crumb, pressed && styles.pressed]}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t("debate.back")}
        >
          <Glyph name="back" size={16} color={D.soft} />
          <View style={styles.crumbWords}>
            <Text
              style={styles.crumbText}
              numberOfLines={1}
              maxFontSizeMultiplier={1.4}
            >
              <Text style={styles.crumbTitle}>{title}</Text>
              {subtitle && subtitleFits ? ` · ${subtitle}` : ""}
            </Text>
            {/* An unseen copy: the place name shows only when it fits whole. */}
            {subtitle ? (
              <Text
                style={[styles.crumbText, styles.crumbMeasure]}
                maxFontSizeMultiplier={1.4}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                onTextLayout={(event) =>
                  setSubtitleFits(event.nativeEvent.lines.length <= 1)
                }
              >
                <Text style={styles.crumbTitle}>{title}</Text>
                {` · ${subtitle}`}
              </Text>
            ) : null}
          </View>
        </Pressable>
        <DebateNavActions debateId={data?.debateId ?? null} />
      </View>
      <OfflineBanner />
      <ArrivalBanner screen="debate" />
      {data ? (
        <Animated.View entering={entering} style={styles.fill}>
          <Animated.FlatList
            ref={list}
            data={items}
            keyExtractor={(item) =>
              item.type === "row" ? item.row.reply.id : item.type
            }
            itemLayoutAnimation={listLayout}
            {...barScroll}
            contentContainerStyle={{
              paddingBottom: DEBATE_BAR_CLEARANCE + insets.bottom,
              flexGrow: 1,
            }}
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
                <View style={styles.line} />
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
                  {depth === 0 &&
                  index > 0 &&
                  items[index - 1]?.type === "row" ? (
                    <View style={styles.line} />
                  ) : null}
                  <ReplyRow
                    reply={reply}
                    depth={depth}
                    answers={answers}
                    debateId={data.debateId}
                    onRespond={(target) =>
                      setAnswering({
                        id: target.id,
                        author: target.author,
                        name: authorName(target.author),
                        body: target.body,
                      })
                    }
                    flash={flashFor(reply.id)}
                    targetIsYours={yours.has(reply.target.postId)}
                  />
                </Animated.View>
              );
            }}
          />
          {/* Words scrolling up soften under the breadcrumb, not slice. */}
          <LinearGradient
            pointerEvents="none"
            colors={[D.bg, "rgba(0,0,0,0)"]}
            style={styles.crumbFade}
          />
        </Animated.View>
      ) : error ? (
        <ErrorState error={error} onRetry={onRetry} />
      ) : (
        <View style={styles.fill}>
          <Skeleton shape="thread" />
        </View>
      )}
      <DebateBar>
        {field || proofAsk ? (
          <Glass style={styles.field}>
            <Pressable
              style={({ pressed }) => [
                styles.fieldPress,
                pressed && styles.pressed,
              ]}
              onPress={() => (field ? setAnswering(field.root) : backUp())}
              accessibilityRole="button"
              accessibilityLabel={
                field
                  ? t("debate.field.challenge.a11y", { name: field.root.name })
                  : t("debate.field.backUp.a11y")
              }
              testID="debate-field"
            >
              {viewer?.signedIn ? (
                <View style={styles.fieldFace}>
                  <Mascot name={viewer.name} mascot={viewer.mascot} size={24} />
                </View>
              ) : null}
              <Text
                style={styles.fieldText}
                numberOfLines={1}
                maxFontSizeMultiplier={1.4}
              >
                {field ? t("debate.field.challenge") : t("debate.field.backUp")}
              </Text>
            </Pressable>
          </Glass>
        ) : null}
      </DebateBar>
      {answering ? (
        <ReplySheet
          target={answering}
          locked={!!viewer?.signedIn && !viewer.checkPassedAt}
          askProofLeft={viewer?.signedIn ? viewer.askProofLeft : null}
          onVerb={(verb) => respond(answering, verb)}
          onClose={() => setAnswering(null)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: D.bg },
  fill: { flex: 1 },
  line: { height: StyleSheet.hairlineWidth, backgroundColor: D.line },
  crumbBar: {
    backgroundColor: D.bg,
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 16,
    paddingRight: 8,
    paddingBottom: 4,
    gap: 8,
  },
  crumbFade: { position: "absolute", top: 0, left: 0, right: 0, height: 16 },
  crumb: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 44,
  },
  crumbWords: { flex: 1 },
  crumbText: { color: D.soft, fontSize: 15, lineHeight: 20 },
  crumbMeasure: { position: "absolute", left: 0, right: 0, opacity: 0 },
  crumbTitle: { color: D.text, fontWeight: "600" },
  pressed: { opacity: 0.5 },
  field: { flex: 1, borderRadius: 32, overflow: "hidden" },
  fieldPress: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 18,
  },
  fieldFace: { width: 24, height: 24, borderRadius: 7, overflow: "hidden" },
  fieldText: { flex: 1, color: D.soft, fontSize: 17 },
});
