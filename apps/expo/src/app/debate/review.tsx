/**
 * Review how a post is argued: four ✓/✗ rows. Ticks from people
 * who challenged the post show on it without names; crosses go privately to
 * its author. Only people who passed the skills check can review.
 */
import type { Href } from "expo-router";
import type { ComponentProps, ReactNode } from "react";
import { useState } from "react";
import {
  AccessibilityInfo,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { TRPCClientError } from "@trpc/client";

import { REVIEW_CHECKS } from "@acme/validators";

import type { ReviewChoices } from "~/components/debate/karma/review-choices";
import type { RouterOutputs } from "~/utils/api";
import { useRequireSignIn } from "~/components/account/SignInRequest";
import { useShownBody } from "~/components/debate/BillionPost";
import { LoadFailed } from "~/components/debate/karma/parts";
import { firstName } from "~/components/debate/karma/profile-view";
import {
  choose,
  reviewPayload,
  viewerChallenged,
} from "~/components/debate/karma/review-choices";
import { ReviewRow } from "~/components/debate/karma/ReviewRow";
import {
  D,
  DebateSymbol,
  fadeIn,
  haptic,
  PressScale,
  SkeletonBlock,
  SYMBOL,
  VERB,
} from "~/components/debate/kit";
import { MissingOptionRow } from "~/components/debate/MissingOptionRow";
import { Avatar } from "~/components/debate/ui";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { trpc } from "~/utils/api";
import { authClient } from "~/utils/auth";

type Thread = RouterOutputs["debate"]["thread"];
type Translate = ReturnType<typeof useAppTranslation>["t"];
type SFName = ComponentProps<typeof DebateSymbol>["name"];

export default function ReviewScreen() {
  const { t } = useAppTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { postId } = useLocalSearchParams<{ postId: string }>();
  const { data: session, isPending: sessionPending } = authClient.useSession();
  const thread = useQuery(trpc.debate.thread.queryOptions({ postId }));

  let body: ReactNode;
  if (thread.isError)
    body = <LoadFailed onRetry={() => void thread.refetch()} />;
  else if (!thread.data || sessionPending) body = <ReviewSkeleton />;
  else body = <ReviewBody thread={thread.data} signedIn={!!session} />;

  return (
    <View style={[styles.screen, { paddingBottom: insets.bottom }]}>
      <View style={styles.header}>
        <View style={styles.headerSide}>
          <PressScale
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel={t("karma.review.cancel")}
            hitSlop={10}
          >
            <Text style={styles.cancel} maxFontSizeMultiplier={1.6}>
              {t("karma.review.cancel")}
            </Text>
          </PressScale>
        </View>
        <Text
          style={styles.title}
          accessibilityRole="header"
          maxFontSizeMultiplier={1.6}
        >
          {t("karma.review.title")}
        </Text>
        <View style={styles.headerSide} />
      </View>
      {body}
    </View>
  );
}

function ReviewBody({
  thread,
  signedIn,
}: {
  thread: Thread;
  signedIn: boolean;
}) {
  const { t } = useAppTranslation();
  const { post } = thread;
  const mine = post.author.kind === "person" && post.author.isYou;

  let blocked: ReactNode = null;
  if (!signedIn) blocked = <SignInToReview />;
  else if (post.removed)
    blocked = (
      <Blocked symbol={SYMBOL.error} title={t("karma.review.removed")} />
    );
  else if (mine)
    blocked = <Blocked symbol="person.fill" title={t("karma.review.own")} />;
  else if (!post.viewer.canReview) blocked = <Locked />;

  const preview = post.removed ? null : (
    <PostPreview post={post} billId={thread.debate.bill?.id} />
  );
  if (!blocked) return <ReviewForm thread={thread} preview={preview} />;
  return (
    <ScrollView contentContainerStyle={styles.content}>
      {preview}
      {blocked}
    </ScrollView>
  );
}

function ReviewForm({
  thread,
  preview,
}: {
  thread: Thread;
  preview: ReactNode;
}) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { post } = thread;
  const [choices, setChoices] = useState<ReviewChoices>({});
  const payload = reviewPayload(post.id, choices);
  const challenged = viewerChallenged(thread.replies, post.id);
  const review = useMutation(
    trpc.debate.review.mutationOptions({
      onSuccess: () => {
        haptic.commit();
        AccessibilityInfo.announceForAccessibility(t("karma.review.sent"));
        void queryClient.invalidateQueries(trpc.debate.pathFilter());
        router.back();
      },
      onError: (error) => {
        haptic.error();
        AccessibilityInfo.announceForAccessibility(sendError(error, t));
      },
    }),
  );
  const sending = review.isPending;

  return (
    <>
      <ScrollView contentContainerStyle={styles.content}>
        {preview}
        <Text style={styles.heading} accessibilityRole="header">
          {t("karma.review.heading")}
        </Text>
        <View style={styles.card}>
          {REVIEW_CHECKS.map((check, i) => (
            <ReviewRow
              key={check}
              check={check}
              choice={choices[check]}
              divider={i > 0}
              disabled={sending}
              onChoose={(choice) =>
                setChoices((current) => choose(current, check, choice))
              }
            />
          ))}
        </View>
        <MissingOptionRow list="review" targetId={post.id} variant="button" />
        {post.viewer.reviewed ? (
          <Text style={styles.footer}>{t("karma.review.again")}</Text>
        ) : null}
        <Text style={styles.footer}>{footerOf(post, challenged, t)}</Text>
        {review.isError ? (
          <Animated.Text
            entering={fadeIn}
            style={styles.error}
            accessibilityLiveRegion="polite"
          >
            {sendError(review.error, t)}
          </Animated.Text>
        ) : null}
      </ScrollView>
      <PressScale
        style={[styles.send, !payload && styles.sendIdle]}
        disabled={!payload || sending}
        onPress={() => {
          if (payload) review.mutate(payload);
        }}
        accessibilityRole="button"
        accessibilityLabel={
          sending ? t("karma.review.sending") : t("karma.review.send")
        }
        accessibilityHint={payload ? undefined : t("karma.review.pickOne")}
        accessibilityState={{ disabled: !payload || sending, busy: sending }}
      >
        <Text
          style={[styles.sendText, !payload && styles.sendTextIdle]}
          maxFontSizeMultiplier={1.6}
        >
          {sending ? t("karma.review.sending") : t("karma.review.send")}
        </Text>
      </PressScale>
    </>
  );
}

function footerOf(post: Thread["post"], challenged: boolean, t: Translate) {
  if (post.author.kind !== "person")
    return challenged
      ? t("karma.review.footerPublicOfficial")
      : t("karma.review.footerPrivateOfficial");
  const name = firstName(post.author.name);
  return challenged
    ? t("karma.review.footerPublic", { name })
    : t("karma.review.footerPrivate", { name });
}

function sendError(error: unknown, t: Translate) {
  if (!(error instanceof TRPCClientError)) return t("karma.review.failed");
  switch (error.message) {
    case "CHECK_REQUIRED":
      return t("karma.review.lockedTitle");
    case "OWN_POST":
      return t("karma.review.own");
    case "TARGET_REMOVED":
    case "NOT_FOUND":
      return t("karma.review.removed");
  }
  return error.data ? t("karma.review.failed") : t("karma.offline");
}

function PostPreview({
  post,
  billId,
}: {
  post: Thread["post"];
  billId: string | undefined;
}) {
  const { t } = useAppTranslation();
  const body = useShownBody(post, billId);
  const name =
    post.author.kind === "deleted"
      ? t("karma.deleted")
      : post.author.kind === "blocked"
        ? t("debate.blockedAuthor")
        : post.author.kind === "billion"
          ? "Billion"
          : post.author.name;
  return (
    <View style={styles.post}>
      <Avatar author={post.author} />
      <View style={styles.postBody}>
        <Text style={styles.postHead}>
          <Text style={styles.postName}>{name}</Text>{" "}
          <Text style={{ color: VERB[post.kind].color }}>
            {t(`karma.kind.${post.kind}`)}
          </Text>
        </Text>
        <Text style={styles.postText}>{body}</Text>
        {post.source ? (
          <View style={styles.source}>
            <Text style={styles.sourceText}>“{post.source.text}”</Text>
            <Text style={styles.sourceLabel}>{post.source.label}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

function Blocked({
  symbol,
  title,
  body,
  action,
}: {
  symbol: SFName;
  title: string;
  body?: string;
  action?: { label: string; onPress: () => void };
}) {
  return (
    <Animated.View
      entering={fadeIn}
      style={styles.blocked}
      accessibilityLiveRegion="polite"
    >
      <DebateSymbol name={symbol} color={D.muted} size={26} />
      <Text style={styles.blockedTitle}>{title}</Text>
      {body ? <Text style={styles.blockedBody}>{body}</Text> : null}
      {action ? (
        <PressScale
          style={styles.blockedAction}
          onPress={action.onPress}
          accessibilityRole="button"
          accessibilityLabel={action.label}
        >
          <Text style={styles.blockedActionText}>{action.label}</Text>
        </PressScale>
      ) : null}
    </Animated.View>
  );
}

function Locked() {
  const { t } = useAppTranslation();
  const router = useRouter();
  return (
    <Blocked
      symbol={SYMBOL.lock}
      title={t("karma.review.lockedTitle")}
      body={t("karma.review.lockedBody")}
      action={{
        label: t("karma.review.seeSkills"),
        onPress: () => {
          haptic.tap();
          router.push("/skills-check" as Href);
        },
      }}
    />
  );
}

function SignInToReview() {
  const { t } = useAppTranslation();
  const requireSignIn = useRequireSignIn();
  return (
    <Blocked
      symbol="person.crop.circle"
      title={t("karma.review.signInTitle")}
      action={{
        label: t("karma.review.signIn"),
        onPress: () =>
          requireSignIn(t("karma.review.signInReason"), () => undefined),
      }}
    />
  );
}

function ReviewSkeleton() {
  return (
    <View style={styles.content} accessibilityElementsHidden>
      <View style={styles.post}>
        <SkeletonBlock width={36} height={36} radius={18} />
        <View style={styles.skeletonLines}>
          <SkeletonBlock width="45%" />
          <SkeletonBlock width="95%" />
          <SkeletonBlock width="80%" />
        </View>
      </View>
      <SkeletonBlock width="50%" height={20} style={styles.skeletonHeading} />
      <SkeletonBlock width="100%" height={256} radius={14} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: D.sheet },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingTop: 18,
    paddingBottom: 14,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.hair,
  },
  headerSide: { width: 80 },
  cancel: { color: D.text, fontSize: 17 },
  title: {
    flex: 1,
    textAlign: "center",
    color: D.text,
    fontSize: 17,
    fontWeight: "700",
  },
  content: { padding: 16, paddingBottom: 32 },
  post: {
    flexDirection: "row",
    gap: 12,
    paddingBottom: 20,
    marginBottom: 20,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.hair,
  },
  postBody: { flex: 1, gap: 6 },
  postHead: { fontSize: 16 },
  postName: { color: D.text, fontWeight: "600" },
  postText: { color: D.text, fontSize: 16, lineHeight: 22 },
  source: {
    borderLeftWidth: 2,
    borderLeftColor: D.faint,
    paddingLeft: 12,
    marginTop: 4,
    gap: 4,
  },
  sourceText: { color: D.text, fontSize: 16, lineHeight: 22 },
  sourceLabel: { color: D.muted, fontSize: 14 },
  heading: {
    color: D.text,
    fontSize: 20,
    fontWeight: "700",
    marginBottom: 12,
  },
  card: { backgroundColor: D.card, borderRadius: 14, overflow: "hidden" },
  footer: { color: D.muted, fontSize: 15, lineHeight: 20, marginTop: 12 },
  error: { color: D.danger, fontSize: 15, lineHeight: 20, marginTop: 12 },
  send: {
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 8,
    minHeight: 52,
    borderRadius: 26,
    backgroundColor: D.text,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  sendIdle: { backgroundColor: D.button },
  sendText: { color: D.onAccent, fontSize: 17, fontWeight: "700" },
  sendTextIdle: { color: D.faint },
  blocked: { alignItems: "center", gap: 10, paddingVertical: 28 },
  blockedTitle: {
    color: D.text,
    fontSize: 18,
    fontWeight: "700",
    textAlign: "center",
  },
  blockedBody: {
    color: D.muted,
    fontSize: 16,
    lineHeight: 22,
    textAlign: "center",
  },
  blockedAction: {
    marginTop: 8,
    minHeight: 48,
    paddingHorizontal: 22,
    borderRadius: 24,
    backgroundColor: D.text,
    alignItems: "center",
    justifyContent: "center",
  },
  blockedActionText: { color: D.onAccent, fontSize: 16, fontWeight: "700" },
  skeletonLines: { flex: 1, gap: 10 },
  skeletonHeading: { marginBottom: 12 },
});
