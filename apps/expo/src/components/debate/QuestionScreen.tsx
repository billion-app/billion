/**
 * A debate's question and its arguments, both sides at equal weight, each with
 * its response total and what's waiting on you. A quiet prompt pinned at the
 * bottom opens your own argument.
 */
import type { UseQueryResult } from "@tanstack/react-query";
import { useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import type { Framework } from "@acme/validators";
import { FRAMEWORK_DEBATES } from "@acme/validators";

import type { RouterOutputs } from "~/utils/api";
import { useRequireSignIn } from "~/components/account/SignInRequest";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { trpc } from "~/utils/api";
import { useWriteGate } from "./actions";
import { D, DebateSymbol, enterRow, haptic, PressScale, SYMBOL } from "./kit";
import { firstScreen } from "./model/first-screen";
import { initials } from "./model/format";
import { ArgumentHead, postStyles } from "./Post";
import {
  Chip,
  EmptyState,
  ErrorState,
  FRAMEWORK_NAME,
  IconButton,
  M,
  NavBar,
  OfflineBanner,
  Skeleton,
  styles as ui,
  useArrivals,
  useCrossFade,
} from "./ui";

type DebateView = RouterOutputs["debate"]["get"];
type Card = DebateView["arguments"][number];
type ListRow =
  | { kind: "card"; card: Card; unfolded: boolean }
  | { kind: "more"; count: number };

/** Lead arguments, the fold (or what it held), then people's arguments. */
function listRows(args: readonly Card[], open: boolean): ListRow[] {
  const { lead, folded, people } = firstScreen(args);
  const card = (unfolded: boolean) => (c: Card) =>
    ({ kind: "card", card: c, unfolded }) as const;
  return [
    ...lead.map(card(false)),
    ...(open
      ? folded.map(card(true))
      : folded.length
        ? [{ kind: "more", count: folded.length } as const]
        : []),
    ...people.map(card(false)),
  ];
}

export function QuestionScreen({
  query,
  framework,
}: {
  query: UseQueryResult<DebateView, unknown>;
  framework?: Framework;
}) {
  const { t } = useAppTranslation();
  const debate = query.data;
  const arrivals = useArrivals(debate?.arguments.map((a) => a.id));
  const [refreshing, setRefreshing] = useState(false);
  const [unfolded, setUnfolded] = useState(false);
  const fw = framework ?? debate?.framework ?? null;
  const entering = useCrossFade(!!debate);

  const title = debate?.measure
    ? t("debate.question.measureTitle", { number: debate.measure.number })
    : fw
      ? t(FRAMEWORK_NAME[fw])
      : t("debate.question.title");
  const subtitle =
    debate?.measure?.displayTitle ??
    debate?.measure?.title ??
    (fw ? t("debate.framework.subtitle") : null);

  return (
    <View style={styles.screen}>
      <NavBar
        title={title}
        subtitle={subtitle}
        right={<DebateNavActions debateId={debate?.id ?? null} />}
      />
      <OfflineBanner />
      {debate ? (
        <Animated.View entering={entering} style={styles.fill}>
          <FlatList
            data={listRows(debate.arguments, unfolded)}
            keyExtractor={(row) =>
              row.kind === "card" ? row.card.id : "official-more"
            }
            contentContainerStyle={{ paddingBottom: 24, flexGrow: 1 }}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                tintColor={D.muted}
                onRefresh={() => {
                  setRefreshing(true);
                  void query.refetch().finally(() => setRefreshing(false));
                }}
              />
            }
            ListHeaderComponent={
              <View>
                <View style={styles.head}>
                  <Text
                    style={styles.question}
                    accessibilityRole="header"
                    maxFontSizeMultiplier={1.6}
                  >
                    {debate.question}
                  </Text>
                  {fw ? <FrameworkNote framework={fw} /> : null}
                </View>
                <View style={ui.hair} />
              </View>
            }
            ItemSeparatorComponent={() => <View style={ui.hair} />}
            ListFooterComponent={<PuzzleLink />}
            ListEmptyComponent={
              <EmptyState
                title={t("debate.question.empty")}
                body={t("debate.question.emptyBody")}
              />
            }
            renderItem={({ item }) =>
              item.kind === "more" ? (
                <ShowMoreRow
                  count={item.count}
                  onPress={() => setUnfolded(true)}
                />
              ) : (
                <Animated.View
                  entering={
                    item.unfolded || arrivals.isNew(item.card.id)
                      ? enterRow
                      : undefined
                  }
                >
                  <ArgumentRow card={item.card} debate={debate} />
                </Animated.View>
              )
            }
          />
        </Animated.View>
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <Skeleton shape="question" />
      )}
      {debate ? <AddArgumentPrompt debateId={debate.id} /> : null}
    </View>
  );
}

/** Share and Your turn, with what you owe as a badge. */
export function DebateNavActions({ debateId }: { debateId: string | null }) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const requireSignIn = useRequireSignIn();
  const viewer = useQuery(trpc.debate.viewer.queryOptions());
  const owed = viewer.data?.owedCount ?? 0;
  return (
    <>
      {debateId ? (
        <IconButton
          symbol={SYMBOL.share}
          label={t("debate.share")}
          onPress={() =>
            router.push({ pathname: "/debate/share", params: { debateId } })
          }
        />
      ) : null}
      <IconButton
        symbol={owed ? SYMBOL.inboxFull : SYMBOL.inbox}
        label={
          owed
            ? t("debate.inboxCount", { count: owed })
            : t("debate.inbox.title")
        }
        badge={owed}
        onPress={() =>
          requireSignIn(t("debate.signIn.inbox"), () =>
            router.push("/debate/inbox"),
          )
        }
      />
    </>
  );
}

function FrameworkNote({ framework }: { framework: Framework }) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const rival = FRAMEWORK_DEBATES[framework].rival;
  return (
    <View style={{ marginTop: 10, gap: 6 }}>
      <Text
        style={styles.note}
        accessibilityRole="link"
        onPress={() =>
          router.push({
            pathname: "/debate/framework/[framework]",
            params: { framework: rival },
          })
        }
      >
        {t("debate.framework.rival", { name: t(FRAMEWORK_NAME[rival]) })} ›
      </Text>
      <Text style={styles.note}>{t("debate.framework.note")}</Text>
    </View>
  );
}

function ArgumentRow({ card, debate }: { card: Card; debate: DebateView }) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const name =
    card.author.kind === "deleted"
      ? t("debate.deletedAccount")
      : card.author.name;
  return (
    <Pressable
      onPress={() =>
        router.push({
          pathname: "/debate/post/[postId]",
          params: { postId: card.id },
        })
      }
      style={({ pressed }) => [
        styles.row,
        pressed && { backgroundColor: D.card },
      ]}
      accessibilityRole="button"
      accessibilityLabel={t("debate.a11y.openArgument", { name })}
    >
      <View style={{ flex: 1 }}>
        <ArgumentHead
          author={card.author}
          side={card.side}
          measure={debate.measure}
          body={card.body}
          removed={card.removed}
          large={false}
          lines={4}
        >
          <ResponseMeta
            responses={card.responseCount}
            waiting={card.waitingOnYou}
          />
        </ArgumentHead>
      </View>
      <View style={styles.chevron}>
        <DebateSymbol name={SYMBOL.chevron} size={14} color={D.faint} />
      </View>
    </Pressable>
  );
}

/** The neutral fold over the official guide's extra arguments. */
function ShowMoreRow({
  count,
  onPress,
}: {
  count: number;
  onPress: () => void;
}) {
  const { t } = useAppTranslation();
  return (
    <Pressable
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [
        styles.moreRow,
        pressed && { backgroundColor: D.card },
      ]}
      accessibilityRole="button"
      accessibilityLabel={t("debate.question.showMore", { count })}
    >
      <Text style={styles.moreText}>
        {t("debate.question.showMore", { count })}
      </Text>
      <DebateSymbol name="chevron.down" size={13} color={D.secondary} />
    </Pressable>
  );
}

/** "5 responses · 2 waiting on you", or "No responses yet". */
export function ResponseMeta({
  responses,
  waiting,
}: {
  responses: number;
  waiting: number;
}) {
  const { t } = useAppTranslation();
  return (
    <Text style={postStyles.meta}>
      {responses
        ? t("debate.responses", { count: responses })
        : t("debate.noResponses")}
      {waiting ? (
        <Text style={postStyles.due}>
          {" "}
          · {t("debate.waiting", { count: waiting })}
        </Text>
      ) : null}
    </Text>
  );
}

/** The daily puzzle, at the end of the list. */
function PuzzleLink() {
  const { t } = useAppTranslation();
  const router = useRouter();
  return (
    <View style={styles.puzzle}>
      <Chip
        symbol="puzzlepiece"
        label={t("debate.puzzleLink")}
        onPress={() => router.push("/puzzle")}
      />
    </View>
  );
}

/** Threads-like: your initials and "Add your own argument…", pinned at the bottom. */
function AddArgumentPrompt({ debateId }: { debateId: string }) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const gate = useWriteGate();
  const viewer = useQuery(trpc.debate.viewer.queryOptions()).data;
  const locked = !!viewer?.signedIn && !viewer.checkPassedAt;
  return (
    <View style={[styles.dock, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      <View style={styles.dockAvatar}>
        {viewer?.signedIn ? (
          <Text style={styles.dockInitials} maxFontSizeMultiplier={1}>
            {initials(viewer.name)}
          </Text>
        ) : (
          <DebateSymbol name="person.fill" size={14} color={D.text} />
        )}
      </View>
      <PressScale
        style={styles.field}
        scaleTo={0.99}
        onPress={() =>
          gate("argument", () =>
            router.push({
              pathname: "/debate/compose",
              params: { mode: "argument", debateId },
            }),
          )
        }
        accessibilityRole="button"
        accessibilityLabel={t("debate.addArgument.a11y")}
        accessibilityHint={locked ? t("debate.bar.locked") : undefined}
      >
        <Text style={styles.fieldText} numberOfLines={1}>
          {t("debate.addArgument")}
        </Text>
        {locked ? (
          <DebateSymbol name={SYMBOL.lock} size={13} color={D.faint} />
        ) : null}
      </PressScale>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: D.bg },
  fill: { flex: 1 },
  head: { paddingHorizontal: M, paddingTop: 18, paddingBottom: 18 },
  question: {
    color: D.text,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: "700",
    letterSpacing: -0.4,
  },
  note: { color: D.muted, fontSize: 14, lineHeight: 20 },
  row: { flexDirection: "row", alignItems: "center", paddingRight: 14 },
  chevron: { width: 16, alignItems: "flex-end" },
  moreRow: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: M,
    paddingVertical: 14,
  },
  moreText: { flex: 1, color: D.secondary, fontSize: 15 },
  puzzle: {
    paddingHorizontal: M,
    paddingVertical: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: D.hair,
  },
  dock: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingTop: 10,
    paddingHorizontal: M,
    backgroundColor: D.bg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: D.hair,
  },
  dockAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#48484C",
    alignItems: "center",
    justifyContent: "center",
  },
  dockInitials: { color: "#FFF", fontSize: 12, fontWeight: "600" },
  field: {
    flex: 1,
    minHeight: 40,
    borderRadius: 20,
    backgroundColor: D.card,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  fieldText: { flex: 1, color: D.muted, fontSize: 15 },
});
