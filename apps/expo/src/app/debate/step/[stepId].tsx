import { StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import type { RouterOutputs } from "~/utils/api";
import { D } from "~/components/debate/kit";
import { FlashText } from "~/components/debate/Post";
import { LinkedDebate, StepNumber } from "~/components/debate/Steps";
import { ThreadScreen } from "~/components/debate/ThreadScreen";
import { M, useAuthorName } from "~/components/debate/ui";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { trpc } from "~/utils/api";

type StepThread = RouterOutputs["debate"]["stepThread"];

export default function StepThreadRoute() {
  const { stepId } = useLocalSearchParams<{ stepId: string }>();
  const { t } = useAppTranslation();
  const authorName = useAuthorName();
  const query = useQuery(trpc.debate.stepThread.queryOptions({ stepId }));
  const thread = query.data;
  const n = thread ? thread.step.position + 1 : null;
  const whose = thread
    ? thread.argument.author.kind === "official"
      ? t(
          thread.argument.side === "yes"
            ? "debate.post.title.supporters"
            : thread.argument.side === "no"
              ? "debate.post.title.opponents"
              : "debate.post.title.official",
        )
      : t("debate.post.title.person", {
          name: authorName(thread.argument.author),
        })
    : null;
  const whoseInline = thread
    ? thread.argument.author.kind === "official"
      ? t(
          thread.argument.side === "yes"
            ? "debate.bar.supporters"
            : thread.argument.side === "no"
              ? "debate.bar.opponents"
              : "debate.bar.official",
        )
      : t("debate.bar.person", { name: authorName(thread.argument.author) })
    : null;
  const argumentIsYours =
    thread?.argument.author.kind === "person" && thread.argument.author.isYou;
  return (
    <ThreadScreen
      // A new stepId is a new thread: drop the reply the bar was aimed at.
      key={stepId}
      title={
        n
          ? t("debate.step.title", { n: String(n) })
          : t("debate.question.title")
      }
      subtitle={whose}
      data={
        thread
          ? {
              debateId: thread.debate.id,
              rootId: thread.argument.id,
              rootIsYours: !!argumentIsYours,
              rootStepId: thread.step.id,
              replies: thread.replies,
            }
          : undefined
      }
      error={query.error}
      onRetry={() => void query.refetch()}
      onRefresh={() => query.refetch()}
      respondable={
        !!thread &&
        !argumentIsYours &&
        !thread.argument.removed &&
        !thread.argument.closed
      }
      defaultTarget={
        thread && n
          ? {
              key: thread.step.id,
              name: t("debate.bar.step", { n: String(n) }),
              mini: <StepNumber label={String(n)} size={22} />,
              retargeted: false,
            }
          : null
      }
      emptyTitle={t("debate.step.empty")}
      emptyBody={t("debate.post.noRepliesBody")}
      header={(flash) =>
        thread && whoseInline ? (
          <StepHeader thread={thread} whose={whoseInline} flash={flash} />
        ) : null
      }
    />
  );
}

function StepHeader({
  thread,
  whose,
  flash,
}: {
  thread: StepThread;
  whose: string;
  flash: Parameters<typeof FlashText>[0]["flash"];
}) {
  const { t } = useAppTranslation();
  const { step } = thread;
  const n = String(step.position + 1);
  return (
    <View style={styles.head}>
      <Text style={styles.caption}>
        {step.wordedBy === "billion"
          ? t("debate.step.byBillion", { whose })
          : t("debate.step.byAuthor", { n, whose })}
      </Text>
      <View style={styles.row}>
        <StepNumber label={n} size={28} />
        <View style={{ flex: 1 }}>
          <FlashText style={styles.text} text={step.text} flash={flash} />
          {step.linkedDebate ? (
            <LinkedDebate debate={step.linkedDebate} reason={step.reason} />
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { paddingHorizontal: M, paddingTop: 16, paddingBottom: 16, gap: 8 },
  caption: { color: D.muted, fontSize: 13 },
  row: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  text: {
    color: D.text,
    fontSize: 21,
    lineHeight: 27,
    fontWeight: "600",
    letterSpacing: -0.2,
  },
});
