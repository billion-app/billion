import { useEffect, useRef, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated from "react-native-reanimated";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import type { ReviewCheck } from "@acme/validators";

import type { AppStringKey } from "~/i18n/app-strings";
import type { RouterOutputs } from "~/utils/api";
import { useRequireSignIn } from "~/components/account/SignInRequest";
import {
  D,
  DebateSymbol,
  enterRow,
  exitRow,
  listLayout,
  SYMBOL,
  VERB,
} from "~/components/debate/kit";
import { debateProblem } from "~/components/debate/model/problems";
import { scrollToClear } from "~/components/debate/model/toast-clear";
import { RequestPair, RequestState, VERB_PAST } from "~/components/debate/Post";
import {
  usePendingResolutions,
  useToastInset,
} from "~/components/debate/store";
import {
  AgeText,
  Avatar,
  EmptyState,
  ErrorState,
  M,
  NavBar,
  OfflineBanner,
  Pill,
  Skeleton,
  useAuthorName,
  useCrossFade,
} from "~/components/debate/ui";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { trpc } from "~/utils/api";

type Inbox = RouterOutputs["debate"]["inbox"];
type Item = Inbox["owed"][number];

const CHECK_NAME: Record<ReviewCheck, AppStringKey> = {
  sourceSaysWhatItClaims: "debate.check.sourceSaysWhatItClaims",
  answersThisExactStep: "debate.check.answersThisExactStep",
  noStepSkipped: "debate.check.noStepSkipped",
  arguesTheClaim: "debate.check.arguesTheClaim",
};

/** Your turn: what you owe, oldest first, and the private notes on your posts. */
export default function InboxRoute() {
  const { t } = useAppTranslation();
  const inbox = useQuery(trpc.debate.inbox.queryOptions());
  const pending = usePendingResolutions();
  const requireSignIn = useRequireSignIn();
  const [refreshing, setRefreshing] = useState(false);
  const entering = useCrossFade(!!inbox.data);
  // A request answered here stays in view, settled, until you leave.
  const [kept, setKept] = useState<
    Map<string, { item: Item; resolution: "accepted" | "no_proof" }>
  >(new Map());
  const owed = inbox.data?.owed;
  const newly = (owed ?? []).filter((item) => {
    const resolution = pending.get(item.request.id);
    return resolution && kept.get(item.request.id)?.resolution !== resolution;
  });
  if (newly.length) {
    const next = new Map(kept);
    for (const item of newly) {
      const resolution = pending.get(item.request.id);
      if (resolution) next.set(item.request.id, { item, resolution });
    }
    setKept(next);
  }

  const live = new Set((owed ?? []).map((i) => i.request.id));
  const items = [
    ...(owed ?? []),
    ...[...kept.values()]
      .filter((k) => !live.has(k.item.request.id))
      .map((k) => k.item),
  ].sort(
    (a, b) =>
      new Date(a.request.createdAt).getTime() -
      new Date(b.request.createdAt).getTime(),
  );
  const resolutionOf = (item: Item) =>
    pending.get(item.request.id) ??
    (live.has(item.request.id)
      ? null
      : (kept.get(item.request.id)?.resolution ?? null));

  // A one-tap answer counts the moment it's made, before the server has it.
  const answeredHere = (owed ?? []).filter((item) =>
    pending.has(item.request.id),
  ).length;

  const toastCover = useToastInset();
  // The room made for a toast stays after it leaves: shrinking it would snap
  // a list scrolled to its end back down in one frame.
  const [bottomRoom, setBottomRoom] = useState(40);
  if (toastCover > bottomRoom) setBottomRoom(toastCover);
  const scroll = useRef<ScrollView>(null);
  const scrollY = useRef(0);
  const viewport = useRef(0);
  // Where each row sits in the list, and its answer buttons within the row
  // (absent once answered).
  const rowTops = useRef(new Map<string, number>());
  const buttons = useRef(new Map<string, { y: number; height: number }>());
  const [layoutVersion, setLayoutVersion] = useState(0);
  const relayout = () => setLayoutVersion((v) => v + 1);
  useEffect(() => {
    const targets = [...buttons.current].flatMap(([id, foot]) => {
      const rowTop = rowTops.current.get(id);
      if (rowTop === undefined) return [];
      const top = rowTop + styles.item.paddingTop + foot.y;
      return [{ top, bottom: top + foot.height }];
    });
    const delta = scrollToClear({
      targets,
      scrollY: scrollY.current,
      viewport: viewport.current,
      cover: toastCover,
    });
    if (delta > 0)
      scroll.current?.scrollTo({ y: scrollY.current + delta, animated: true });
  }, [toastCover, layoutVersion]);

  const signedOut =
    inbox.isError && debateProblem(inbox.error).kind === "signedOut";
  const data = inbox.data;

  return (
    <View style={styles.screen}>
      <NavBar title={t("debate.inbox.title")} />
      <OfflineBanner />
      {data ? (
        <Animated.View entering={entering} style={{ flex: 1 }}>
          <ScrollView
            ref={scroll}
            onLayout={(event) => {
              viewport.current = event.nativeEvent.layout.height;
            }}
            onScroll={(event) => {
              scrollY.current = event.nativeEvent.contentOffset.y;
            }}
            scrollEventThrottle={16}
            contentContainerStyle={{
              paddingBottom: bottomRoom,
              flexGrow: 1,
            }}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                tintColor={D.muted}
                onRefresh={() => {
                  setRefreshing(true);
                  void inbox.refetch().finally(() => setRefreshing(false));
                }}
              />
            }
          >
            {data.record.of ? (
              <View style={styles.record}>
                <Text style={styles.recordText}>
                  {t("debate.inbox.record", {
                    answered: Math.min(
                      data.record.answered + answeredHere,
                      data.record.of,
                    ),
                    of: data.record.of,
                  })}
                </Text>
                <Text style={styles.private}>{t("debate.inbox.private")}</Text>
              </View>
            ) : null}
            {items.length ? (
              items.map((item) => (
                <Animated.View
                  key={item.request.id}
                  entering={enterRow}
                  exiting={exitRow}
                  layout={listLayout}
                  onLayout={(event) => {
                    rowTops.current.set(
                      item.request.id,
                      event.nativeEvent.layout.y,
                    );
                    relayout();
                  }}
                >
                  <OwedItem
                    item={item}
                    resolution={resolutionOf(item)}
                    onButtonsLayout={(foot) => {
                      if (foot) buttons.current.set(item.request.id, foot);
                      else buttons.current.delete(item.request.id);
                      relayout();
                    }}
                  />
                </Animated.View>
              ))
            ) : (
              <EmptyState
                title={t("debate.inbox.empty")}
                body={t("debate.inbox.emptyBody")}
              />
            )}
            {data.crosses.length ? (
              <View style={styles.notes}>
                <Text style={styles.notesTitle} accessibilityRole="header">
                  {t("debate.inbox.notes")}
                </Text>
                <Text style={styles.private}>
                  {t("debate.inbox.notesBody")}
                </Text>
                {data.crosses.map((cross) => (
                  <CrossNote
                    key={`${cross.postId}-${String(cross.createdAt)}`}
                    cross={cross}
                  />
                ))}
              </View>
            ) : null}
          </ScrollView>
        </Animated.View>
      ) : signedOut ? (
        <EmptyState title={t("debate.signIn.inbox")}>
          <Pill
            label={t("debate.signIn.button")}
            tone="primary"
            style={{ alignSelf: "center" }}
            onPress={() =>
              requireSignIn(
                t("debate.signIn.inbox"),
                () => void inbox.refetch(),
              )
            }
          />
        </EmptyState>
      ) : inbox.isError ? (
        <ErrorState error={inbox.error} onRetry={() => void inbox.refetch()} />
      ) : (
        <Skeleton shape="inbox" />
      )}
    </View>
  );
}

function OwedItem({
  item,
  resolution,
  onButtonsLayout,
}: {
  item: Item;
  resolution: "accepted" | "no_proof" | null;
  /** Where the answer buttons sit in the row, or null once answered. */
  onButtonsLayout: (foot: { y: number; height: number } | null) => void;
}) {
  useEffect(() => {
    if (resolution) onButtonsLayout(null);
    // Reported once per change of state; the callback is a fresh closure.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolution]);
  const { t } = useAppTranslation();
  const router = useRouter();
  const name = useAuthorName()(item.request.author);
  const { request, yourPost } = item;
  const context = [yourPost.measureLabel, yourPost.debateQuestion]
    .filter(Boolean)
    .join(" · ");
  return (
    <View style={styles.item}>
      <Avatar author={request.author} />
      <View style={styles.main}>
        <View style={styles.headRow}>
          <Text style={styles.name}>
            {name}{" "}
            <Text style={[styles.verb, { color: VERB[request.kind].color }]}>
              {t(VERB_PAST[request.kind])}
            </Text>
          </Text>
          <View style={{ marginLeft: "auto" }}>
            <AgeText when={request.createdAt} />
          </View>
        </View>
        <Pressable
          onPress={() =>
            router.push({
              pathname: "/debate/post/[postId]",
              params: { postId: yourPost.id },
            })
          }
          accessibilityRole="link"
          accessibilityLabel={t("debate.inbox.openA11y", { context })}
        >
          <Text style={styles.context} numberOfLines={1}>
            {context} ›
          </Text>
        </Pressable>
        <View style={styles.said}>
          <Text style={styles.saidText}>
            {t("debate.inbox.youSaid", {
              text: request.quote?.text ?? yourPost.excerpt,
            })}
          </Text>
        </View>
        <Text style={styles.their}>{request.body}</Text>
        {resolution ? (
          <RequestState
            kind={request.kind}
            resolution={resolution}
            yours
            name={name}
          />
        ) : (
          <View
            style={styles.foot}
            onLayout={(event) => {
              const { y, height } = event.nativeEvent.layout;
              onButtonsLayout({ y, height });
            }}
          >
            <RequestPair reply={request} debateId="" />
          </View>
        )}
      </View>
    </View>
  );
}

function CrossNote({ cross }: { cross: Inbox["crosses"][number] }) {
  const { t } = useAppTranslation();
  const router = useRouter();
  return (
    <Pressable
      onPress={() =>
        router.push({
          pathname: "/debate/post/[postId]",
          params: { postId: cross.postId },
        })
      }
      style={({ pressed }) => [
        styles.cross,
        pressed && { backgroundColor: D.button },
      ]}
      accessibilityRole="button"
    >
      <Text style={styles.crossPost} numberOfLines={2}>
        “{cross.excerpt}”
      </Text>
      {cross.failedChecks.map((check) => (
        <View key={check} style={styles.crossRow}>
          <DebateSymbol
            name={SYMBOL.cross}
            size={11}
            color={D.muted}
            weight="bold"
          />
          <Text style={styles.crossText}>{t(CHECK_NAME[check])}</Text>
        </View>
      ))}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: D.bg },
  record: { paddingHorizontal: M, paddingTop: 14, paddingBottom: 4 },
  recordText: { color: D.text, fontSize: 15, fontWeight: "600" },
  private: { color: D.muted, fontSize: 13, marginTop: 2 },
  item: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: M,
    paddingTop: 16,
    paddingBottom: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.hair,
  },
  main: { flex: 1, minWidth: 0 },
  headRow: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  name: { flexShrink: 1, color: D.text, fontSize: 15, fontWeight: "600" },
  verb: { fontSize: 13, fontWeight: "500" },
  context: { color: D.muted, fontSize: 13, marginTop: 2 },
  said: {
    marginTop: 8,
    borderLeftWidth: 2,
    borderLeftColor: "#48484A",
    paddingLeft: 10,
  },
  saidText: { color: D.muted, fontSize: 14, lineHeight: 20 },
  their: { color: D.text, fontSize: 15, lineHeight: 21, marginTop: 6 },
  foot: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  notes: { paddingHorizontal: M, paddingTop: 28, gap: 8 },
  notesTitle: { color: D.text, fontSize: 17, fontWeight: "600" },
  cross: { padding: 12, borderRadius: 12, backgroundColor: D.card, gap: 6 },
  crossPost: { color: D.text, fontSize: 14, lineHeight: 20 },
  crossRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  crossText: { color: D.muted, fontSize: 13 },
});
