import { ScrollView, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import { D } from "~/components/debate/kit";
import { ArgumentHead } from "~/components/debate/Post";
import { DebateNavActions } from "~/components/debate/QuestionScreen";
import { StepRow } from "~/components/debate/Steps";
import { useStepActivity } from "~/components/debate/store";
import {
  EmptyState,
  ErrorState,
  M,
  NavBar,
  OfflineBanner,
  Skeleton,
  useAuthorName,
  useCrossFade,
} from "~/components/debate/ui";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { trpc } from "~/utils/api";

/** An argument split into the steps it takes, each answerable on its own. */
export default function StepsRoute() {
  const { postId } = useLocalSearchParams<{ postId: string }>();
  const { t } = useAppTranslation();
  const authorName = useAuthorName();
  const activity = useStepActivity();
  const thread = useQuery(trpc.debate.thread.queryOptions({ postId }));
  const steps = useQuery(trpc.debate.steps.queryOptions({ postId }));
  const post = thread.data?.post;
  const list = steps.data?.steps ?? [];
  const byBillion = list.some((s) => s.wordedBy === "billion");
  const error = thread.error ?? steps.error;
  const entering = useCrossFade(!!post && !!steps.data);
  return (
    <View style={styles.screen}>
      <NavBar
        title={
          list.length
            ? t("debate.steps.title", { count: list.length })
            : t("debate.steps.titleEmpty")
        }
        subtitle={
          !list.length || !post
            ? null
            : byBillion
              ? t("debate.steps.byBillion")
              : post.author.kind === "person" && post.author.isYou
                ? t("debate.steps.byYou")
                : t("debate.steps.byAuthor", { name: authorName(post.author) })
        }
        right={<DebateNavActions debateId={thread.data?.debate.id ?? null} />}
      />
      <OfflineBanner />
      {post && steps.data ? (
        <Animated.View entering={entering} style={{ flex: 1 }}>
          <ScrollView
            contentContainerStyle={{ paddingBottom: 32, flexGrow: 1 }}
          >
            <ArgumentHead
              author={post.author}
              side={post.side}
              measure={thread.data?.debate.measure ?? null}
              body={post.body}
              removed={post.removed}
              large={false}
            />
            {!steps.data.available ? (
              <EmptyState
                title={t("debate.steps.unavailable")}
                body={t("debate.steps.unavailableBody")}
              />
            ) : list.length ? (
              <>
                {byBillion ? (
                  <Text style={styles.caption}>
                    {t("debate.steps.caption")}
                  </Text>
                ) : null}
                {list.map((step, i) => (
                  <StepRow
                    key={step.id}
                    step={step}
                    last={i === list.length - 1}
                    activity={activity.get(step.id)}
                  />
                ))}
              </>
            ) : (
              <EmptyState title={t("debate.steps.empty")} />
            )}
          </ScrollView>
        </Animated.View>
      ) : error ? (
        <ErrorState
          error={error}
          onRetry={() => {
            void thread.refetch();
            void steps.refetch();
          }}
        />
      ) : (
        <View>
          <Skeleton shape="steps" />
          {post && !steps.data ? (
            <Text style={styles.splitting} accessibilityLiveRegion="polite">
              {t("debate.steps.splitting")}
            </Text>
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: D.bg },
  caption: {
    color: D.muted,
    fontSize: 13,
    paddingHorizontal: M + 48,
    paddingBottom: 4,
  },
  splitting: {
    color: D.muted,
    fontSize: 13,
    textAlign: "center",
    marginTop: 8,
  },
});
