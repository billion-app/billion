/**
 * The share sheet (#455 sharing, owner Dec 8): a 9:16 card preview that
 * builds in once the sheet has opened, and four targets under it. The preview is the
 * card itself, scaled down, and Stories captures that same view, so what the
 * person sees is exactly the image that goes out.
 *
 * Params: `debateId` (the question card), `mindChangeOn` (your own mind change
 * on that post), or `puzzleDate` + `solvedOn` (today's puzzle result).
 */
import type { NativeStackNavigationProp } from "expo-router";
import type { ReactNode } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { PixelRatio, StyleSheet, Text, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { captureRef } from "react-native-view-shot";
import { useNetworkState } from "expo-network";
import { useLocalSearchParams, useNavigation, useRouter } from "expo-router";

import type { ShareRequest } from "~/components/share/share-request";
import type { ReadyShare } from "~/components/share/useShareCard";
import {
  D,
  DebateSymbol,
  PressScale,
  SkeletonBlock,
  SYMBOL,
} from "~/components/debate/kit";
import { parseShareParams } from "~/components/share/share-request";
import { ShareTargets } from "~/components/share/ShareTargets";
import {
  buildInMs,
  CARD_SIZE,
  StoryCardView,
} from "~/components/share/StoryCard";
import { useShareCard } from "~/components/share/useShareCard";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { appShareUrl, shareBaseUrl } from "~/utils/share";
import { shareHost } from "~/utils/share-url";

/** Instagram's story size, whatever the device's pixel density. */
const STORY_PX = { width: 1080, height: 1920 } as const;

/** If the sheet never reports that it finished rising, start anyway. */
const SETTLE_FALLBACK_MS = 700;

/**
 * When the sheet finished rising (its own `transitionEnd`), or null while it
 * still is, so the card builds in on a still sheet instead of riding up with
 * it.
 */
function useSheetSettledAt() {
  const navigation =
    useNavigation<
      NativeStackNavigationProp<Record<string, object | undefined>>
    >();
  const [settledAt, setSettledAt] = useState<number | null>(null);
  useEffect(() => {
    const settle = () => setSettledAt((current) => current ?? Date.now());
    const fallback = setTimeout(settle, SETTLE_FALLBACK_MS);
    const unsubscribe = navigation.addListener("transitionEnd", (event) => {
      if (!event.data.closing) settle();
    });
    return () => {
      clearTimeout(fallback);
      unsubscribe();
    };
  }, [navigation]);
  return settledAt;
}

export default function DebateShareRoute() {
  const params = useLocalSearchParams();
  const request = parseShareParams(params);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useAppTranslation();
  const shownAt = useSheetSettledAt();

  return (
    <View style={[s.sheet, { paddingBottom: insets.bottom + 16 }]}>
      <View style={s.top}>
        <Text style={s.srOnly} accessibilityRole="header">
          {t("shareDebate.heading")}
        </Text>
        <PressScale
          style={s.close}
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel={t("shareDebate.close")}
          hitSlop={8}
        >
          <DebateSymbol
            name={SYMBOL.close}
            size={15}
            weight="semibold"
            color={D.muted}
          />
        </PressScale>
      </View>
      {request ? (
        <ShareBody request={request} shownAt={shownAt} />
      ) : (
        <Message text={t("shareDebate.loadError")} />
      )}
    </View>
  );
}

function ShareBody({
  request,
  shownAt,
}: {
  request: ShareRequest;
  shownAt: number | null;
}) {
  const { t, language } = useAppTranslation();
  const state = useShareCard(request, t, language);
  const network = useNetworkState();
  const offline =
    network.isConnected === false || network.isInternetReachable === false;

  switch (state.status) {
    case "loading":
      return offline ? (
        <Message text={t("shareDebate.offline")} symbol={SYMBOL.offline} />
      ) : (
        <Preview>
          {(scale) => (
            <SkeletonBlock
              width={CARD_SIZE.width * scale}
              height={CARD_SIZE.height * scale}
              radius={22 * scale}
            />
          )}
        </Preview>
      );
    case "error":
      return (
        <Message
          text={offline ? t("shareDebate.offline") : t("shareDebate.loadError")}
          symbol={offline ? SYMBOL.offline : SYMBOL.error}
          retry={state.retry}
        />
      );
    case "notYours":
      return <Message text={t("shareDebate.notYours")} />;
    case "ready":
      return <ReadyBody share={state} shownAt={shownAt} />;
  }
}

function ReadyBody({
  share,
  shownAt,
}: {
  share: ReadyShare;
  /** When the card began building in; null while the sheet is still rising. */
  shownAt: number | null;
}) {
  const { t, language, formatDate } = useAppTranslation();
  const reduce = useReducedMotion();
  const cardRef = useRef<View>(null);
  const base = shareBaseUrl();
  const url = appShareUrl(share.page, share.surface, language);

  const capture = useCallback(async () => {
    const settle =
      // Tapped before the card mounted: it will by the fallback at the latest.
      (shownAt ?? Date.now() + SETTLE_FALLBACK_MS) +
      buildInMs(share.card.kind, reduce) -
      Date.now();
    if (settle > 0) await new Promise((done) => setTimeout(done, settle));
    return captureRef(cardRef, {
      format: "png",
      result: "tmpfile",
      width: STORY_PX.width / PixelRatio.get(),
      height: STORY_PX.height / PixelRatio.get(),
    });
  }, [shownAt, share.card.kind, reduce]);

  if (!base || !url) return <Message text={t("shareDebate.loadError")} />;

  return (
    <>
      <Preview>
        {(scale) => (
          <View
            style={{
              width: CARD_SIZE.width * scale,
              height: CARD_SIZE.height * scale,
            }}
          >
            {shownAt !== null ? (
              <View
                style={{
                  transformOrigin: "top left",
                  transform: [{ scale }],
                }}
              >
                <StoryCardView
                  card={share.card}
                  host={shareHost(base)}
                  play
                  reduce={reduce}
                  t={t}
                  dateLabel={
                    share.card.kind === "puzzle"
                      ? formatDate(share.card.date, {
                          month: "short",
                          day: "numeric",
                        })
                      : undefined
                  }
                  captureRef={cardRef}
                />
              </View>
            ) : null}
          </View>
        )}
      </Preview>
      <ShareTargets
        url={url}
        message={share.message}
        event={{
          content_id: share.contentId,
          content_type: share.surface,
          surface: share.surface,
        }}
        capture={capture}
      />
    </>
  );
}

/** The space above the targets, with the card scaled to fit it. */
function Preview({ children }: { children: (scale: number) => ReactNode }) {
  const [box, setBox] = useState<{ width: number; height: number } | null>(
    null,
  );
  const scale = box
    ? Math.min(1, box.width / CARD_SIZE.width, box.height / CARD_SIZE.height)
    : 0;
  return (
    <View
      style={s.preview}
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        setBox({ width: width - 48, height: height - 24 });
      }}
    >
      {scale > 0 ? children(scale) : null}
    </View>
  );
}

function Message({
  text,
  symbol,
  retry,
}: {
  text: string;
  symbol?: (typeof SYMBOL)[keyof typeof SYMBOL];
  retry?: () => void;
}) {
  const { t } = useAppTranslation();
  return (
    <View style={s.message} accessibilityLiveRegion="polite">
      {symbol ? <DebateSymbol name={symbol} size={26} color={D.muted} /> : null}
      <Text style={s.messageText} maxFontSizeMultiplier={1.6}>
        {text}
      </Text>
      {retry ? (
        <PressScale
          style={s.retry}
          onPress={retry}
          accessibilityRole="button"
          accessibilityLabel={t("shareDebate.retry")}
        >
          <Text style={s.retryText} maxFontSizeMultiplier={1.6}>
            {t("shareDebate.retry")}
          </Text>
        </PressScale>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: D.sheet },
  top: {
    flexDirection: "row",
    justifyContent: "flex-end",
    paddingHorizontal: 16,
    paddingTop: 14,
  },
  srOnly: { position: "absolute", width: 1, height: 1, opacity: 0 },
  close: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: D.button,
    alignItems: "center",
    justifyContent: "center",
  },
  preview: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  message: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
    paddingHorizontal: 32,
  },
  messageText: {
    color: D.text,
    fontSize: 16,
    lineHeight: 22,
    textAlign: "center",
  },
  retry: {
    backgroundColor: D.button,
    borderRadius: 999,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  retryText: { color: D.text, fontSize: 15, fontWeight: "600" },
});
