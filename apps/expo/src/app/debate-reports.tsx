/**
 * Where a moderator reads what readers reported and decides. Keeping, hiding
 * and putting back change only what readers see, never the writer's words, so
 * every choice here can be undone. Only people on the server's moderator list
 * can load it.
 */
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useMutation, useQuery } from "@tanstack/react-query";

import type { RouterOutputs } from "~/utils/api";
import { Choice, D, SolidButton, TextButton } from "~/components/debate/parts";
import { createRouteErrorBoundary } from "~/components/RouteErrorBoundary";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { debateErrorKey, refreshDebate } from "~/hooks/useDebate";
import { sf } from "~/styles";
import { trpc } from "~/utils/api";

export const ErrorBoundary = createRouteErrorBoundary("debate-reports");

type Report = RouterOutputs["debate"]["reports"][number];

export default function ReportsScreen() {
  const { t } = useAppTranslation();
  const insets = useSafeAreaInsets();
  const [hidden, setHidden] = useState(false);
  const query = useQuery(trpc.debate.reports.queryOptions({ hidden }));
  const review = useMutation(
    trpc.debate.review.mutationOptions({
      onError: (error) => Alert.alert(t(debateErrorKey(error))),
      onSuccess: () => void refreshDebate(),
    }),
  );

  const confirmWriter = (report: Report) =>
    Alert.alert(
      t("debate.mod.hideWriter", { name: report.writer ?? "?" }),
      t("debate.mod.hideWriterBody"),
      [
        { text: t("debate.cancel"), style: "cancel" },
        {
          text: t("debate.mod.hide"),
          style: "destructive",
          onPress: () =>
            review.mutate({ claimId: report.id, action: "hideWriter" }),
        },
      ],
    );

  return (
    <View style={s.screen}>
      <View style={{ height: insets.top }} />
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}>
        <Text style={s.title} accessibilityRole="header">
          {t("debate.mod.title")}
        </Text>
        <View style={s.tabs}>
          <Choice
            label={t("debate.mod.toReview")}
            selected={!hidden}
            onPress={() => setHidden(false)}
            small
            testID="reports-tab-review"
          />
          <Choice
            label={t("debate.mod.hidden")}
            selected={hidden}
            onPress={() => setHidden(true)}
            small
            testID="reports-tab-hidden"
          />
        </View>

        {query.isPending ? (
          <ActivityIndicator color={D.soft} style={{ marginTop: 60 }} />
        ) : query.error ? (
          <Text style={s.soft}>{t(debateErrorKey(query.error))}</Text>
        ) : query.data.length === 0 ? (
          <Text style={s.soft}>
            {t(hidden ? "debate.mod.noneHidden" : "debate.mod.none")}
          </Text>
        ) : (
          query.data.map((report) => (
            <View key={report.id} style={s.card} testID={`report-${report.id}`}>
              <View style={s.head}>
                <Text style={s.writer} numberOfLines={1}>
                  {report.writer ?? "?"}
                </Text>
                {report.hidden && !hidden ? (
                  <Text style={s.isHidden}>{t("debate.mod.isHidden")}</Text>
                ) : null}
              </View>
              <Text style={s.body}>{report.body}</Text>
              {report.quote ? (
                <View style={s.bar}>
                  <Text style={s.quote}>{report.quote}</Text>
                </View>
              ) : null}
              {report.sourceUrl ? (
                <Text style={s.soft2} numberOfLines={1}>
                  {t("debate.mod.source")}: {report.sourceUrl}
                </Text>
              ) : null}
              {report.bill ? (
                <Text style={s.soft2} numberOfLines={2}>
                  {report.bill}
                </Text>
              ) : null}
              {report.reports ? (
                <Text style={s.reasons}>
                  {report.reports === 1
                    ? t("debate.mod.report")
                    : t("debate.mod.reports", { count: report.reports })}
                  {" · "}
                  {report.reasons
                    .map((entry) =>
                      entry.count > 1
                        ? `${t(`debate.report.${entry.reason}`)} ×${entry.count}`
                        : t(`debate.report.${entry.reason}`),
                    )
                    .join(", ")}
                </Text>
              ) : null}
              <View style={s.actions}>
                {report.hidden && !hidden ? (
                  // Reports already hid it. Agreeing clears it from the list.
                  <>
                    <SolidButton
                      label={t("debate.mod.keepHidden")}
                      onPress={() =>
                        review.mutate({ claimId: report.id, action: "hide" })
                      }
                      disabled={review.isPending}
                      style={s.action}
                      testID={`report-hide-${report.id}`}
                    />
                    <TextButton
                      label={t("debate.mod.putBack")}
                      onPress={() =>
                        review.mutate({ claimId: report.id, action: "keep" })
                      }
                      disabled={review.isPending}
                      testID={`report-keep-${report.id}`}
                    />
                  </>
                ) : (
                  <>
                    <SolidButton
                      label={t(
                        hidden ? "debate.mod.putBack" : "debate.mod.keep",
                      )}
                      onPress={() =>
                        review.mutate({ claimId: report.id, action: "keep" })
                      }
                      disabled={review.isPending}
                      style={s.action}
                      testID={`report-keep-${report.id}`}
                    />
                    {hidden ? null : (
                      <TextButton
                        label={t("debate.mod.hide")}
                        color={D.no}
                        onPress={() =>
                          review.mutate({ claimId: report.id, action: "hide" })
                        }
                        disabled={review.isPending}
                        testID={`report-hide-${report.id}`}
                      />
                    )}
                  </>
                )}
              </View>
              {report.writer ? (
                <TextButton
                  label={t("debate.mod.hideWriter", { name: report.writer })}
                  color={D.soft}
                  onPress={() => confirmWriter(report)}
                  disabled={review.isPending}
                  style={s.writerAction}
                />
              ) : null}
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: D.ground },
  title: {
    ...sf.bold,
    fontSize: 24,
    lineHeight: 29,
    color: D.text,
    paddingHorizontal: D.page,
    paddingTop: 8,
  },
  tabs: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: D.page,
    paddingTop: 14,
    paddingBottom: 6,
  },
  soft: {
    ...sf.medium,
    fontSize: 15,
    lineHeight: 21,
    color: D.soft,
    paddingHorizontal: D.page,
    paddingTop: 24,
  },
  card: {
    paddingHorizontal: D.page,
    paddingVertical: 18,
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.line,
  },
  head: { flexDirection: "row", alignItems: "center", gap: 10 },
  writer: { ...sf.semibold, fontSize: 15, color: D.name, flexShrink: 1 },
  isHidden: { ...sf.semibold, fontSize: 13, color: D.no },
  body: { ...sf.medium, fontSize: 17, lineHeight: 24, color: D.text },
  bar: { borderLeftWidth: 2, borderLeftColor: D.thread, paddingLeft: 10 },
  quote: { ...sf.medium, fontSize: 14, lineHeight: 20, color: D.soft },
  soft2: { ...sf.medium, fontSize: 13, color: D.faded },
  reasons: { ...sf.semibold, fontSize: 13, color: D.open },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
    paddingTop: 6,
  },
  action: { paddingHorizontal: 22 },
  writerAction: { alignSelf: "flex-start" },
});
