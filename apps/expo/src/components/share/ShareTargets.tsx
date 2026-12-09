/**
 * The four ways out of the share sheet: Stories (the captured card), Messages
 * and More (the link), and Copy link. Sharing earns nothing and changes no
 * ordering (#455 SH6); it only records that a share happened.
 */
import type { SymbolViewProps } from "expo-symbols";
import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Linking,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated from "react-native-reanimated";
import * as Clipboard from "expo-clipboard";
import { LinearGradient } from "expo-linear-gradient";

import type { ShareEvent } from "~/utils/share";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { shareImageFileToInstagramStory, shareLink } from "~/utils/share";
import { D, DebateSymbol, fadeIn, haptic, PressScale } from "../debate/kit";

type Target = "stories" | "messages" | "copy" | "more";
type SFName = Extract<SymbolViewProps["name"], string>;

const COPIED_MS = 1600;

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
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
    },
    [],
  );

  const run = async (target: Target, action: () => Promise<boolean>) => {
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

  const messages = () =>
    run("messages", async () => {
      const body = encodeURIComponent(`${message} ${url}`);
      // iOS takes `sms:&body=`, Android `sms:?body=`. A device without
      // Messages falls through to the system sheet, which still has the link.
      const sms =
        Platform.OS === "ios" ? `sms:&body=${body}` : `sms:?body=${body}`;
      try {
        await Linking.openURL(sms);
        return true;
      } catch {
        return shareLink(url, message, event);
      }
    });

  const copy = () =>
    run("copy", async () => {
      await Clipboard.setStringAsync(url);
      haptic.tap();
      setCopied(true);
      AccessibilityInfo.announceForAccessibility(
        t("shareDebate.copiedAnnouncement"),
      );
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
      copiedTimer.current = setTimeout(() => setCopied(false), COPIED_MS);
      return true;
    });

  const more = () => run("more", () => shareLink(url, message, event));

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
          label={t("shareDebate.messages")}
          hint={t("shareDebate.messagesHint")}
          busy={busy === "messages"}
          disabled={busy !== null}
          onPress={() => void messages()}
          tile={<SymbolTile name="message.fill" color="#34C759" />}
          testID="debate-share-messages"
        />
        <TargetButton
          label={copied ? t("shareDebate.copied") : t("shareDebate.copy")}
          busy={false}
          disabled={busy !== null}
          onPress={() => void copy()}
          tile={
            <SymbolTile name={copied ? "checkmark" : "link"} color={D.button} />
          }
          labelKey={copied ? "copied" : "copy"}
          testID="debate-share-copy"
        />
        <TargetButton
          label={t("shareDebate.more")}
          hint={t("shareDebate.moreHint")}
          busy={busy === "more"}
          disabled={busy !== null}
          onPress={() => void more()}
          tile={<SymbolTile name="ellipsis" color={D.button} />}
          testID="debate-share-more"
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
  labelKey,
  testID,
}: {
  label: string;
  hint?: string;
  tile: ReactNode;
  busy: boolean;
  disabled: boolean;
  onPress: () => void;
  /** Changes when the label swaps, so the new label fades in. */
  labelKey?: string;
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
      <Animated.View key={labelKey} entering={labelKey ? fadeIn : undefined}>
        <Text style={s.label} maxFontSizeMultiplier={1.6}>
          {label}
        </Text>
      </Animated.View>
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
