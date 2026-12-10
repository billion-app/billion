/**
 * Sharing earns nothing and changes no ordering; it only records that a share
 * happened.
 */
import type { SymbolViewProps } from "expo-symbols";
import type { ReactNode } from "react";
import { useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";

import type { ShareEvent } from "~/utils/share";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { shareCardImage, shareImageFileToInstagramStory } from "~/utils/share";
import { D, DebateSymbol, fadeIn, haptic, PressScale } from "../debate/kit";

type Target = "stories" | "share";
type SFName = Extract<SymbolViewProps["name"], string>;

export function ShareTargets({
  url,
  message,
  event,
  capture,
}: {
  url: string;
  message: string;
  event: ShareEvent;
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

  const stories = () =>
    run("stories", async () =>
      shareImageFileToInstagramStory(
        await capture(),
        url,
        t("shareDebate.dialogTitle"),
        event,
      ),
    );

  const native = () =>
    run("share", async () =>
      shareCardImage(
        await capture(),
        url,
        message,
        t("shareDebate.dialogTitle"),
        event,
      ),
    );

  return (
    <View>
      <View style={s.row}>
        <TargetButton
          label={t("shareDebate.stories")}
          hint={t("shareDebate.storiesHint")}
          busy={busy === "stories"}
          disabled={busy !== null}
          onPress={() => void stories()}
          tile={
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
          }
          testID="debate-share-stories"
        />
        <TargetButton
          label={t("shareDebate.share")}
          hint={t("shareDebate.shareHint")}
          busy={busy === "share"}
          disabled={busy !== null}
          onPress={() => void native()}
          tile={<SymbolTile name="square.and.arrow.up" color={D.button} />}
          testID="debate-share-native"
        />
      </View>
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

function SymbolTile({ name, color }: { name: SFName; color: string }) {
  return (
    <View style={[s.tile, { backgroundColor: color }]}>
      <DebateSymbol name={name} size={24} weight="semibold" color="#FFFFFF" />
    </View>
  );
}

function TargetButton({
  label,
  hint,
  tile,
  busy,
  disabled,
  onPress,
  testID,
}: {
  label: string;
  hint?: string;
  tile: ReactNode;
  busy: boolean;
  disabled: boolean;
  onPress: () => void;
  testID: string;
}) {
  return (
    <PressScale
      style={s.target}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled, busy }}
      testID={testID}
    >
      <View>
        {tile}
        {busy ? (
          <View style={s.busy}>
            <ActivityIndicator color="#FFFFFF" />
          </View>
        ) : null}
      </View>
      <Text style={s.label} maxFontSizeMultiplier={1.6}>
        {label}
      </Text>
    </PressScale>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "flex-start",
    paddingHorizontal: 12,
  },
  target: { alignItems: "center", gap: 7, flex: 1 },
  tile: {
    width: 58,
    height: 58,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    borderCurve: "continuous",
    overflow: "hidden",
  },
  busy: {
    ...StyleSheet.absoluteFill,
    borderRadius: 15,
    backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center",
    justifyContent: "center",
  },
  igGlyph: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 2.5,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  igLens: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2.5,
    borderColor: "#FFFFFF",
  },
  label: {
    color: D.text,
    fontSize: 12,
    textAlign: "center",
  },
  failed: {
    color: D.danger,
    fontSize: 13,
    textAlign: "center",
    marginTop: 12,
  },
});
