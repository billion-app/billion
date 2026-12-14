import { StyleSheet, useWindowDimensions, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import type { RouterOutputs } from "~/utils/api";
import { SourceEvidence } from "~/components/debate/evidence";
import { D, DebateSymbol, SYMBOL } from "~/components/debate/kit";
import { isAccessibilitySize } from "~/components/debate/model/text-size";
import {
  ArgumentHead,
  ConcededLine,
  MindButton,
  MoreButton,
  QuoteBar,
  SignalLines,
  VerbPast,
} from "~/components/debate/Post";
import { ThreadScreen } from "~/components/debate/ThreadScreen";
import {
  Avatar,
  Chip,
  FrameworkTag,
  useAuthorName,
} from "~/components/debate/ui";
import { miniStyles } from "~/components/debate/VerbBar";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { trpc } from "~/utils/api";

type Thread = RouterOutputs["debate"]["thread"];
type PostView = Thread["post"];

/**
 * What the bar and the title call this post: "the opponents' argument". At
 * accessibility text sizes the bar says less ("the opponents") so it fits.
 */
function usePostNames() {
  const { t } = useAppTranslation();
  const authorName = useAuthorName();
  const { fontScale } = useWindowDimensions();
  const short = isAccessibilitySize(fontScale);
  return (post: PostView) => {
    const name = authorName(post.author);
    const yours = post.author.kind === "person" && post.author.isYou;
    if (post.kind !== "argument" && yours)
      return {
        title: t("debate.post.title.yourReply"),
        bar: t("debate.post.title.yourReply"),
      };
    if (post.kind !== "argument")
      return {
        title: t("debate.post.title.reply", { name }),
        bar: t("debate.bar.reply", { name }),
      };
    if (post.author.kind === "official") {
      const side =
        post.side === "yes"
          ? "supporters"
          : post.side === "no"
            ? "opponents"
            : "official";
      return {
        title: t(`debate.post.title.${side}`),
        bar: short ? t(`debate.bar.${side}.short`) : t(`debate.bar.${side}`),
      };
    }
    if (yours)
      return {
        title: t("debate.post.title.yours"),
        bar: t("debate.post.title.yours"),
      };
    return {
      title: t("debate.post.title.person", { name }),
      bar: short ? name : t("debate.bar.person", { name }),
    };
  };
}

export default function PostThreadRoute() {
  const { postId } = useLocalSearchParams<{ postId: string }>();
  const { t } = useAppTranslation();
  const query = useQuery(trpc.debate.thread.queryOptions({ postId }));
  const names = usePostNames();
  const thread = query.data;
  const post = thread?.post;
  const mine = post?.author.kind === "person" && post.author.isYou;
  const measure = thread?.debate.measure;
  return (
    <ThreadScreen
      // A new postId is a new thread: drop the reply the bar was aimed at.
      key={postId}
      title={post ? names(post).title : t("debate.question.title")}
      subtitle={
        measure
          ? t("debate.question.measureTitle", { number: measure.number })
          : (thread?.debate.question ?? null)
      }
      data={
        thread && post
          ? {
              debateId: thread.debate.id,
              rootId: post.id,
              rootIsYours: mine,
              ...(post.author.kind === "person"
                ? { rootAuthor: post.author.name }
                : {}),
              rootStepId: null,
              replies: thread.replies,
            }
          : undefined
      }
      error={query.error}
      onRetry={() => void query.refetch()}
      onRefresh={() => query.refetch()}
      respondable={
        !!post &&
        !mine &&
        !post.removed &&
        !post.closed &&
        post.author.kind !== "deleted"
      }
      defaultTarget={
        post
          ? {
              key: post.id,
              name: names(post).bar,
              mini:
                post.author.kind === "official" ? (
                  <View style={miniStyles.doc}>
                    <DebateSymbol
                      name={SYMBOL.source}
                      size={12}
                      color={D.text}
                    />
                  </View>
                ) : (
                  <Avatar author={post.author} size={22} />
                ),
              retargeted: false,
            }
          : null
      }
      emptyTitle={t("debate.post.noReplies")}
      emptyBody={
        mine ? t("debate.post.noRepliesYours") : t("debate.post.noRepliesBody")
      }
      header={(flash) =>
        thread && post ? <PostHeader thread={thread} flash={flash} /> : null
      }
    />
  );
}

function PostHeader({
  thread,
  flash,
}: {
  thread: Thread;
  flash: Parameters<typeof ArgumentHead>[0]["flash"];
}) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const authorName = useAuthorName();
  const { post, debate } = thread;
  const name = authorName(post.author);
  const mine = post.author.kind === "person" && post.author.isYou;
  const canStep = post.kind === "argument" && !post.removed;
  const dimmed = post.closed;
  return (
    <View>
      <View style={dimmed ? styles.dim : undefined}>
        <ArgumentHead
          author={post.author}
          side={post.side}
          measure={debate.measure}
          body={post.body}
          removed={post.removed}
          flash={flash}
          aside={
            post.removed ? null : (
              <MoreButton postId={post.id} mine={mine} name={name} />
            )
          }
          before={
            post.kind !== "argument" ? (
              <View style={{ marginTop: 2 }}>
                <VerbPast kind={post.kind} />
                {post.quote ? <QuoteBar text={post.quote.text} /> : null}
              </View>
            ) : null
          }
        >
          {post.source ? <SourceEvidence source={post.source} /> : null}
          {post.framework ? <FrameworkTag framework={post.framework} /> : null}
          {canStep &&
          (post.stepCount > 0 ||
            (post.author.kind === "official" && thread.stepsOffered)) ? (
            <Chip
              symbol={SYMBOL.steps}
              style={styles.chip}
              label={
                post.stepCount
                  ? t("debate.post.seeSteps", { count: post.stepCount })
                  : t("debate.post.seeInSteps")
              }
              onPress={() =>
                router.push({
                  pathname: "/debate/steps/[postId]",
                  params: { postId: post.id },
                })
              }
            />
          ) : null}
          <SignalLines postId={post.id} signals={post.signals} />
          {!post.removed &&
          !post.closed &&
          !mine &&
          post.author.kind !== "deleted" ? (
            <View style={styles.foot}>
              <MindButton
                postId={post.id}
                done={post.viewer.mindChanged}
                name={name}
              />
            </View>
          ) : null}
        </ArgumentHead>
      </View>
      {post.conceded ? <ConcededLine post={post} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { marginTop: 10 },
  foot: { flexDirection: "row", gap: 8, marginTop: 12 },
  dim: { opacity: 0.5 },
});
