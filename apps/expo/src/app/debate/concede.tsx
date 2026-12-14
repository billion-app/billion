/**
 * The confirm sheet for conceding to a challenge or condition. It names the
 * request being conceded to and says plainly what closes, because conceding
 * is final: the post and its replies stay up, dimmed, and take no replies.
 */
import { useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import { failWith, refreshDebates } from "~/components/debate/actions";
import { D, fadeIn, haptic, PressScale } from "~/components/debate/kit";
import { VerbPast } from "~/components/debate/Post";
import { useFitSheetStyle } from "~/components/debate/sheet-fit";
import { toast } from "~/components/debate/store";
import { Avatar, useAuthorName } from "~/components/debate/ui";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { trpc, trpcClient } from "~/utils/api";

export default function ConcedeSheet() {
  const { requestId, postId } = useLocalSearchParams<{
    requestId: string;
    postId: string;
  }>();
  const { t } = useAppTranslation();
  const router = useRouter();
  const fit = useFitSheetStyle();
  const authorName = useAuthorName();
  const thread = useQuery(trpc.debate.thread.queryOptions({ postId }));
  const [busy, setBusy] = useState(false);

  const data = thread.data;
  const request = data?.replies.find((r) => r.id === requestId);
  // The concession closes the post the request answers and everything under
  // it, so the sheet counts and names what sits in that subtree.
  const targetId = request?.target.postId;
  const under = (id: string) => {
    const replies = data?.replies ?? [];
    const parent = new Map(
      replies.map((r) => [r.id, r.target.postId] as const),
    );
    const inside = (replyId: string) => {
      let at: string | undefined = parent.get(replyId);
      const seen = new Set<string>();
      while (at && !seen.has(at)) {
        if (at === id) return true;
        seen.add(at);
        at = parent.get(at);
      }
      return false;
    };
    return replies.filter((r) => !r.removed && inside(r.id));
  };
  const below = targetId ? under(targetId) : [];
  const targetKind =
    targetId && targetId === data?.post.id
      ? data.post.kind
      : data?.replies.find((r) => r.id === targetId)?.kind;
  const others = below.filter((r) => r.owedByYou && r.id !== requestId);
  const name = request ? authorName(request.author) : "";
  const close = () => router.back();

  const concede = () => {
    if (busy) return;
    setBusy(true);
    haptic.tap();
    trpcClient.debate.concede
      .mutate({ requestId })
      .then(async () => {
        haptic.commit();
        await refreshDebates();
        toast.show({ message: t("debate.toast.conceded") });
        close();
      })
      .catch((error: unknown) => {
        setBusy(false);
        failWith(error, t);
      });
  };

  const open =
    !!request && (request.kind === "challenge" || request.kind === "condition");

  return (
    <View style={[styles.sheet, fit]}>
      <Animated.View entering={fadeIn}>
        <Text style={styles.title} accessibilityRole="header">
          {t("debate.concede.title", {
            kind: t(`debate.noun.${targetKind ?? "argument"}`),
          })}
        </Text>
        {request && open ? (
          <>
            <View style={styles.request}>
              <Avatar author={request.author} size={36} />
              <View style={styles.requestWords}>
                <Text style={styles.requestWho} maxFontSizeMultiplier={1.8}>
                  {name} <VerbPast kind={request.kind} />
                </Text>
                <Text style={styles.requestText} maxFontSizeMultiplier={1.8}>
                  {request.body}
                </Text>
              </View>
            </View>
            <View style={styles.line} />
            <Text style={styles.lead} maxFontSizeMultiplier={1.8}>
              {t("debate.concede.agree", {
                name,
                kind: t(`debate.noun.${targetKind ?? "argument"}`),
              })}
            </Text>
            <Text style={styles.body} maxFontSizeMultiplier={1.8}>
              {t("debate.concede.body", {
                count: below.length,
                n: String(below.length),
                kind: t(`debate.noun.${targetKind ?? "argument"}`),
              })}
              {others.length === 1 && others[0]
                ? ` ${t("debate.concede.otherRequest", {
                    name: authorName(others[0].author),
                  })}`
                : others.length > 1
                  ? ` ${t("debate.concede.otherRequests", {
                      count: others.length,
                      n: String(others.length),
                    })}`
                  : ""}
              {` ${t("debate.concede.final")}`}
            </Text>
            <View style={styles.buttons}>
              <PressScale
                onPress={close}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel={t("debate.compose.cancel")}
                style={[styles.button, styles.cancel, busy && styles.disabled]}
              >
                <Text style={styles.cancelText}>
                  {t("debate.compose.cancel")}
                </Text>
              </PressScale>
              <PressScale
                onPress={concede}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel={t("debate.concede.confirm")}
                accessibilityState={{ disabled: busy, busy }}
                style={[styles.button, styles.confirm, busy && styles.disabled]}
              >
                {busy ? (
                  <ActivityIndicator color="#000000" />
                ) : (
                  <Text style={styles.concedeText}>
                    {t("debate.concede.confirm")}
                  </Text>
                )}
              </PressScale>
            </View>
          </>
        ) : (
          <>
            <Text style={styles.body}>{t("debate.concede.notOpen")}</Text>
            <PressScale
              onPress={close}
              accessibilityRole="button"
              accessibilityLabel={t("debate.compose.cancel")}
              style={[styles.button, styles.cancel]}
            >
              <Text style={styles.cancelText}>
                {t("debate.compose.cancel")}
              </Text>
            </PressScale>
          </>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    backgroundColor: D.sheet,
    paddingTop: 24,
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  title: {
    color: D.text,
    fontSize: 19,
    fontWeight: "600",
    letterSpacing: -0.2,
    marginBottom: 12,
  },
  request: { flexDirection: "row", gap: 12, marginBottom: 16 },
  requestWords: { flex: 1, minWidth: 0, gap: 2 },
  requestWho: {
    color: D.name,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "600",
  },
  requestText: {
    color: D.text,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: "500",
  },
  line: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: D.line,
    marginBottom: 16,
  },
  lead: { color: D.text, fontSize: 16, lineHeight: 22, marginBottom: 10 },
  body: { color: D.soft, fontSize: 15, lineHeight: 21, marginBottom: 20 },
  buttons: { flexDirection: "row", gap: 12 },
  button: {
    flex: 1,
    minHeight: 50,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  cancel: {
    backgroundColor: "transparent",
    borderWidth: 1,
    borderColor: D.edge,
  },
  cancelText: { color: D.text, fontSize: 17, fontWeight: "600" },
  // White, like the thread's other primary pills (Add proof): conceding is
  // the person's own choice, not the condition's or challenge's colour.
  confirm: { flex: 1.2, backgroundColor: "#FFFFFF" },
  concedeText: { color: "#000000", fontSize: 17, fontWeight: "700" },
  disabled: { opacity: 0.5 },
});
