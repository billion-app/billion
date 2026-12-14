/**
 * What a debate card can be sent through: the system share sheet as the main
 * action, one tap away, and Instagram Stories as the quieter second choice.
 * Sharing earns nothing and changes no ordering; it only records that a share
 * happened.
 */
import { useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";

import type { ShareEvent } from "~/utils/share";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import {
  nameShareFile,
  shareCardImage,
  shareImageFileToInstagramStory,
} from "~/utils/share";
import {
  D,
  DebateSymbol,
  fadeIn,
  haptic,
  PressScale,
  SYMBOL,
} from "../debate/kit";

type Target = "stories" | "share";

export function ShareTargets({
  url,
  message,
  event,
  fileName,
  capture,
}: {
  url: string;
  message: string;
  event: ShareEvent;
  /** Shown in the system sheet's header, so it should read as a title. */
  fileName: string;
  /** The card as an image file, once it has finished building in. */
  capture: () => Promise<string>;
}) {
  const { t } = useAppTranslation();
  const [busy, setBusy] = useState<Target | null>(null);
  const [failed, setFailed] = useState(false);
  const run = async (target: Target, action: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(target);
    setFailed(false);
    try {
      await action();
    } catch {
      setFailed(true);
      haptic.error();
    } finally {
      setBusy(null);
    }
  };

  const native = () =>
    run("share", async () =>
      shareCardImage(
        await nameShareFile(await capture(), fileName),
        url,
        message,
        t("shareDebate.dialogTitle"),
        event,
      ),
    );

  const stories = () =>
    run("stories", async () =>
      shareImageFileToInstagramStory(
        await capture(),
        url,
        t("shareDebate.dialogTitle"),
        event,
      ),
    );

  return (
    <View style={s.wrap}>
      <PressScale
        style={s.primary}
        onPress={() => void native()}
        disabled={busy !== null}
        accessibilityRole="button"
        accessibilityLabel={t("shareDebate.share")}
        accessibilityHint={t("shareDebate.shareHint")}
        accessibilityState={{ disabled: busy !== null, busy: busy === "share" }}
        testID="debate-share-native"
      >
        {busy === "share" ? (
          <ActivityIndicator color={D.onAccent} />
        ) : (
          <DebateSymbol
            name={SYMBOL.share}
            size={17}
            weight="semibold"
            color={D.onAccent}
          />
        )}
        <Text style={s.primaryText} maxFontSizeMultiplier={1.6}>
          {t("shareDebate.share")}
        </Text>
      </PressScale>
      <PressScale
        style={s.secondary}
        onPress={() => void stories()}
        disabled={busy !== null}
        accessibilityRole="button"
        accessibilityLabel={t("shareDebate.stories")}
        accessibilityHint={t("shareDebate.storiesHint")}
        accessibilityState={{
          disabled: busy !== null,
          busy: busy === "stories",
        }}
        testID="debate-share-stories"
      >
        {busy === "stories" ? (
          <ActivityIndicator color={D.text} />
        ) : (
          <LinearGradient
            colors={["#F9A03F", "#D62976", "#962FBF"]}
            start={{ x: 0, y: 1 }}
            end={{ x: 1, y: 0 }}
            style={s.tile}
          >
            <View style={s.igGlyph}>
              <View style={s.igLens} />
            </View>
          </LinearGradient>
        )}
        <Text style={s.secondaryText} maxFontSizeMultiplier={1.6}>
          {t("shareDebate.stories")}
        </Text>
      </PressScale>
      {failed ? (
        <Animated.Text
          entering={fadeIn}
          style={s.failed}
          accessibilityLiveRegion="polite"
          maxFontSizeMultiplier={1.6}
        >
          {t("shareDebate.failed")}
        </Animated.Text>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { paddingHorizontal: 20, gap: 10 },
  primary: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: D.text,
    borderRadius: 999,
    paddingVertical: 15,
  },
  primaryText: { color: D.onAccent, fontSize: 17, fontWeight: "600" },
  secondary: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: D.button,
    borderRadius: 999,
    paddingVertical: 12,
  },
  secondaryText: { color: D.text, fontSize: 16, fontWeight: "600" },
  tile: {
    width: 24,
    height: 24,
    borderRadius: 7,
    alignItems: "center",
    justifyContent: "center",
    borderCurve: "continuous",
    overflow: "hidden",
  },
  igGlyph: {
    width: 12,
    height: 12,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  igLens: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
  },
  failed: {
    color: D.danger,
    fontSize: 13,
    textAlign: "center",
    marginTop: 2,
  },
});
