import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated from "react-native-reanimated";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import type { AppStringKey } from "~/i18n/app-strings";
import { useRequireSignIn } from "~/components/account/SignInRequest";
import {
  failWith,
  refreshDebates,
  useParticipate,
} from "~/components/debate/actions";
import {
  D,
  DebateSymbol,
  fadeIn,
  haptic,
  SYMBOL,
} from "~/components/debate/kit";
import { useOpenMissing } from "~/components/debate/MissingOptionRow";
import { useFitSheetStyle } from "~/components/debate/sheet-fit";
import { toast } from "~/components/debate/store";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { queryClient, trpc, trpcClient } from "~/utils/api";

const REASONS = ["abuse", "private_info", "spam"] as const;
const REASON_COPY: Record<(typeof REASONS)[number], AppStringKey> = {
  abuse: "debate.menu.reason.abuse",
  private_info: "debate.menu.reason.private_info",
  spam: "debate.menu.reason.spam",
};

type Stage = "menu" | "report" | "reported";

/**
 * A post's ··· menu: review how it's argued, report abuse, block its author,
 * or remove your own.
 */
export default function PostMenuRoute() {
  const { postId, mine, name, reportable, authorId } = useLocalSearchParams<{
    postId: string;
    mine?: string;
    name?: string;
    /** "0" for Billion's posts, which are challenged or flagged instead. */
    reportable?: string;
    /** Set only for another person's post: the one they can block. */
    authorId?: string;
  }>();
  const { t } = useAppTranslation();
  const router = useRouter();
  const requireSignIn = useRequireSignIn();
  const participate = useParticipate();
  const fit = useFitSheetStyle();
  const openMissing = useOpenMissing();
  const viewer = useQuery(trpc.debate.viewer.queryOptions()).data;
  const [stage, setStage] = useState<Stage>("menu");
  const [busy, setBusy] = useState<string | null>(null);
  const isMine = mine === "1";
  const canReview = !!viewer?.signedIn && !!viewer.checkPassedAt;

  const report = (reason: (typeof REASONS)[number]) => {
    // After a sign-in, iOS can raise its own prompt over the app and this
    // sheet closes behind it, so the thanks goes in a toast that outlasts it.
    const waitedForSignIn = !viewer?.signedIn;
    participate(t("debate.signIn.report"), () => {
      setBusy(reason);
      trpcClient.debate.report
        .mutate({ postId, reason })
        .then(() => {
          haptic.commit();
          // A third report hides the post from the list under this sheet.
          void refreshDebates();
          if (waitedForSignIn) {
            router.back();
            toast.show({
              message: t("debate.toast.reported"),
              durationMs: 10_000,
            });
          } else {
            setStage("reported");
            setTimeout(() => router.back(), 1200);
          }
        })
        .catch((error: unknown) => failWith(error, t))
        .finally(() => setBusy(null));
    });
  };

  const block = (userId: string) =>
    requireSignIn(t("debate.signIn.report"), () =>
      Alert.alert(
        t("debate.menu.blockTitle", { name: name ?? "" }),
        t("debate.menu.blockBody"),
        [
          { text: t("debate.compose.cancel"), style: "cancel" },
          {
            text: t("debate.menu.blockConfirm"),
            style: "destructive",
            onPress: () => {
              setBusy("block");
              trpcClient.debate.block
                .mutate({ userId })
                .then(() => {
                  haptic.commit();
                  void refreshDebates();
                  void queryClient.invalidateQueries({
                    queryKey: trpc.debate.blockedPeople.queryKey(),
                  });
                  router.back();
                  toast.show({
                    message: t("debate.toast.blocked", { name: name ?? "" }),
                  });
                })
                .catch((error: unknown) => failWith(error, t))
                .finally(() => setBusy(null));
            },
          },
        ],
      ),
    );

  const remove = () =>
    Alert.alert(t("debate.menu.removeTitle"), t("debate.menu.removeBody"), [
      { text: t("debate.compose.cancel"), style: "cancel" },
      {
        text: t("debate.menu.removeConfirm"),
        style: "destructive",
        onPress: () => {
          setBusy("remove");
          trpcClient.debate.remove
            .mutate({ postId })
            .then(() => {
              haptic.commit();
              void refreshDebates();
              router.back();
              toast.show({ message: t("debate.toast.removed") });
            })
            .catch((error: unknown) => failWith(error, t))
            .finally(() => setBusy(null));
        },
      },
    ]);

  return (
    <View style={[styles.sheet, fit]}>
      {stage === "menu" ? (
        <Animated.View entering={fadeIn} style={styles.list}>
          {!isMine ? (
            <Row
              label={t("debate.menu.review")}
              detail={canReview ? null : t("debate.menu.reviewLocked")}
              symbol={canReview ? "checklist" : SYMBOL.lock}
              disabled={!canReview}
              onPress={() => {
                router.replace({
                  pathname: "/debate/review",
                  params: { postId },
                });
              }}
            />
          ) : null}
          {!isMine && reportable !== "0" ? (
            <Row
              label={t("debate.menu.report")}
              symbol="flag"
              onPress={() => {
                haptic.tap();
                setStage("report");
              }}
            />
          ) : null}
          {isMine ? (
            <Row
              label={t("debate.menu.remove")}
              symbol="trash"
              danger
              busy={busy === "remove"}
              onPress={remove}
            />
          ) : null}
          {authorId ? (
            <Row
              label={t("debate.menu.block", { name: name ?? "" })}
              symbol="hand.raised"
              danger
              busy={busy === "block"}
              onPress={() => block(authorId)}
            />
          ) : null}
          {!isMine ? (
            <Row
              label={t("debate.missing.row")}
              symbol="plus.bubble"
              onPress={() => openMissing("menu", postId, true)}
            />
          ) : null}
        </Animated.View>
      ) : stage === "report" ? (
        <Animated.View entering={fadeIn}>
          <Text style={styles.heading} accessibilityRole="header">
            {t("debate.menu.reportTitle", { name: name ?? "" })}
          </Text>
          <View style={styles.list}>
            {REASONS.map((reason) => (
              <Row
                key={reason}
                label={t(REASON_COPY[reason])}
                busy={busy === reason}
                disabled={!!busy}
                onPress={() => report(reason)}
              />
            ))}
            <Row
              label={t("debate.missing.otherRow")}
              symbol="text.bubble"
              disabled={!!busy}
              onPress={() =>
                requireSignIn(t("debate.signIn.report"), () =>
                  openMissing("report", postId, true),
                )
              }
            />
          </View>
        </Animated.View>
      ) : (
        <Animated.View
          entering={fadeIn}
          style={styles.done}
          accessibilityLiveRegion="polite"
        >
          <DebateSymbol name="checkmark.circle.fill" size={28} color={D.text} />
          <Text style={styles.doneText}>{t("debate.toast.reported")}</Text>
        </Animated.View>
      )}
    </View>
  );
}

function Row({
  label,
  detail,
  symbol,
  danger,
  disabled,
  busy,
  onPress,
}: {
  label: string;
  detail?: string | null;
  symbol?: Parameters<typeof DebateSymbol>[0]["name"];
  danger?: boolean;
  disabled?: boolean;
  busy?: boolean;
  onPress: () => void;
}) {
  const color = danger ? D.danger : D.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={!!disabled || !!busy}
      style={({ pressed }) => [
        styles.row,
        pressed && { backgroundColor: "#3A3A3C" },
      ]}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
      accessibilityHint={detail ?? undefined}
    >
      <View style={{ flex: 1 }}>
        <Text
          style={[styles.rowText, { color }, disabled && { color: D.muted }]}
        >
          {label}
        </Text>
        {detail ? <Text style={styles.detail}>{detail}</Text> : null}
      </View>
      {busy ? (
        <ActivityIndicator color={D.muted} />
      ) : symbol ? (
        <DebateSymbol
          name={symbol}
          size={17}
          color={disabled ? D.faint : color}
        />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sheet: {
    backgroundColor: D.card,
    paddingTop: 24,
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  heading: {
    color: D.text,
    fontSize: 17,
    fontWeight: "600",
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  list: { borderRadius: 14, overflow: "hidden", backgroundColor: D.button },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 52,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#3A3A3C",
  },
  rowText: { fontSize: 16 },
  detail: { color: D.muted, fontSize: 13, marginTop: 2 },
  done: { alignItems: "center", gap: 10, paddingVertical: 24 },
  doneText: { color: D.text, fontSize: 16, textAlign: "center" },
});
