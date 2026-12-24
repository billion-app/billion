import { useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import type { RouterOutputs } from "~/utils/api";
import { useShownBody } from "~/components/debate/BillionPost";
import { SourceEvidence } from "~/components/debate/evidence";
import { FlagFold, flagSquiggles } from "~/components/debate/Flag";
import { SYMBOL } from "~/components/debate/kit";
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
import { MoveRow, Thumbs } from "~/components/debate/Row";
import { ThreadScreen } from "~/components/debate/ThreadScreen";
import { Chip, FrameworkTag, useAuthorName } from "~/components/debate/ui";
import { ChallengeButton } from "~/components/share/ChallengeButton";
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
  const about = thread?.debate;
  const body = useShownBody(post, about?.bill?.id);
  return (
    <ThreadScreen
      // A new postId is a new thread: drop the reply the bar was aimed at.
      key={postId}
      title={post ? names(post).title : t("debate.question.title")}
      subtitle={
        about?.measure
          ? t("debate.question.measureTitle", { number: about.measure.number })
          : (about?.bill?.number ?? about?.question ?? null)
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
      field={
        post &&
        !mine &&
        !post.removed &&
        !post.closed &&
        post.author.kind !== "deleted"
          ? {
              root: {
                id: post.id,
                author: post.author,
                name: names(post).bar,
                body: body ?? post.body,
              },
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
  const [flagsOpen, setFlagsOpen] = useState(false);
  return (
    <View>
      <View style={dimmed ? styles.dim : undefined}>
        <ArgumentHead
          author={post.author}
          side={post.side}
          about={debate}
          body={post.body}
          removed={post.removed}
          flash={flash}
          squiggles={
            flagsOpen ? flagSquiggles(post.body, post.flags) : undefined
          }
          aside={
            post.removed ? null : (
              <MoreButton postId={post.id} author={post.author} name={name} />
            )
          }
          before={
            post.kind !== "argument" ? (
              <View style={{ marginTop: 2 }}>
                <VerbPast kind={post.kind} />
                {post.quote ? (
                  <QuoteBar
                    text={post.quote.text}
                    reworded={post.quote.reworded}
                  />
                ) : null}
              </View>
            ) : null
          }
        >
          {post.source ? <SourceEvidence source={post.source} /> : null}
          {post.framework ? <FrameworkTag framework={post.framework} /> : null}
          {post.flags.length ? (
            <FlagFold
              flags={post.flags}
              author={post.author}
              open={flagsOpen}
              onToggle={() => setFlagsOpen((was) => !was)}
            />
          ) : null}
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
          post.author.kind !== "deleted" &&
          (!mine || canStep) ? (
            <MoveRow>
              {mine ? null : (
                <>
                  <Thumbs postId={post.id} position={post.viewer.position} />
                  <View style={styles.mind}>
                    <MindButton
                      postId={post.id}
                      done={post.viewer.mindChanged}
                      name={name}
                    />
                  </View>
                </>
              )}
              {canStep ? (
                <View style={mine ? undefined : styles.send}>
                  <ChallengeButton
                    debateId={debate.id}
                    postId={post.id}
                    question={debate.question}
                    mine={mine}
                  />
                </View>
              ) : null}
            </MoveRow>
          ) : null}
        </ArgumentHead>
      </View>
      {post.conceded ? <ConcededLine post={post} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { marginTop: 10 },
  mind: { marginLeft: 4 },
  send: { marginLeft: "auto" },
  dim: { opacity: 0.5 },
});
