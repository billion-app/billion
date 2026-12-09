/**
 * The account's passkeys: when each was added and on what device, add one
 * on this device, or remove one. The server refuses to remove the last way
 * into an account, and this screen says so.
 */
import { useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { useNetworkState } from "expo-network";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { PasskeyFailure } from "~/utils/passkey-outcome";
import { useSignInAgain } from "~/components/account/SignInRequest";
import { D } from "~/components/debate/kit";
import { NavBar } from "~/components/debate/ui";
import { Text } from "~/components/Themed";
import { Icon } from "~/components/ui";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestHair, DigestPalette as P, sf } from "~/styles";
import { authClient } from "~/utils/auth";
import {
  addPasskey,
  listPasskeys,
  passkeysAvailable,
  removePasskey,
} from "~/utils/passkey";

const PASSKEYS = ["passkeys"] as const;

export default function PasskeysScreen() {
  const { t, formatDate } = useAppTranslation();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const signInAgain = useSignInAgain();
  const network = useNetworkState();
  const offline =
    network.isConnected === false || network.isInternetReachable === false;
  const { data: session } = authClient.useSession();
  const passkeys = useQuery({
    queryKey: PASSKEYS,
    queryFn: listPasskeys,
    enabled: Boolean(session),
  });
  const [notice, setNotice] = useState<string | null>(null);

  const failureMessage = (reason: PasskeyFailure) => {
    switch (reason) {
      case "unsupported":
        return t("account.passkeys.unavailable");
      case "alreadyAdded":
        return t("account.passkey.alreadyAdded");
      case "tooMany":
        return t("account.passkey.tooMany");
      case "lastMethod":
        return t("account.passkey.lastMethod");
      default:
        return t("account.signIn.failed");
    }
  };

  const say = (message: string, ok: boolean) => {
    void Haptics.notificationAsync(
      ok
        ? Haptics.NotificationFeedbackType.Success
        : Haptics.NotificationFeedbackType.Error,
    );
    AccessibilityInfo.announceForAccessibility(message);
    setNotice(message);
  };

  const add = useMutation({
    mutationFn: () => addPasskey(session?.user.name ?? ""),
    onSuccess: (outcome) => {
      if (outcome.kind === "cancelled") return;
      if (outcome.kind === "done") {
        void queryClient.invalidateQueries({ queryKey: PASSKEYS });
        return say(t("account.passkeys.added"), true);
      }
      if (outcome.reason === "signInAgain") {
        return signInAgain(t("account.passkey.reauth"), () => add.mutate());
      }
      say(failureMessage(outcome.reason), false);
    },
    onError: () => say(t("account.signIn.failed"), false),
  });

  const remove = useMutation({
    mutationFn: removePasskey,
    onSuccess: (outcome) => {
      if (outcome.kind === "cancelled") return;
      if (outcome.kind === "done") {
        void queryClient.invalidateQueries({ queryKey: PASSKEYS });
        return say(t("account.passkeys.removed"), true);
      }
      say(failureMessage(outcome.reason), false);
    },
    onError: () => say(t("account.signIn.failed"), false),
  });

  const confirmRemove = (id: string) => {
    Alert.alert(
      t("account.passkeys.removeTitle"),
      t("account.passkeys.removeBody"),
      [
        { text: t("account.delete.cancel"), style: "cancel" },
        {
          text: t("account.passkeys.remove"),
          style: "destructive",
          onPress: () => remove.mutate(id),
        },
      ],
    );
  };

  const busy = add.isPending || remove.isPending;
  const items = passkeys.data ?? [];

  return (
    <View style={s.screen}>
      <NavBar title={t("account.passkeys.title")} />
      <ScrollView
        contentContainerStyle={[
          s.content,
          { paddingBottom: insets.bottom + 40 },
        ]}
      >
        <Text style={s.intro}>{t("account.passkeys.intro")}</Text>
        {offline ? (
          <Text style={s.quiet}>{t("account.signIn.offline")}</Text>
        ) : passkeys.isPending ? (
          <ActivityIndicator
            color={P.inkOnNight}
            style={s.loading}
            accessibilityLabel={t("common.loading")}
          />
        ) : passkeys.isError ? (
          <View style={s.group}>
            <Text style={s.quiet}>{t("account.passkeys.loadFailed")}</Text>
            <Pill
              label={t("account.signIn.retry")}
              onPress={() => void passkeys.refetch()}
            />
          </View>
        ) : (
          <View style={s.group}>
            {items.length === 0 ? (
              <Text style={s.quiet}>{t("account.passkeys.empty")}</Text>
            ) : (
              <View>
                {items.map((passkey, i) => {
                  const name = passkey.name ?? t("account.passkeys.unnamed");
                  return (
                    <View
                      key={passkey.id}
                      style={[s.row, i < items.length - 1 && s.divider]}
                    >
                      <View style={s.tile}>
                        <Icon name="shield" size={18} color={P.spark} />
                      </View>
                      <View style={s.body}>
                        <Text style={s.name}>{name}</Text>
                        {passkey.createdAt ? (
                          <Text style={s.added}>
                            {t("account.passkeys.addedOn", {
                              date: formatDate(passkey.createdAt, {
                                year: "numeric",
                                month: "short",
                                day: "numeric",
                              }),
                            })}
                          </Text>
                        ) : null}
                      </View>
                      <Pill
                        label={t("account.passkeys.remove")}
                        accessibilityLabel={t("account.passkeys.removeA11y", {
                          name,
                        })}
                        disabled={busy}
                        onPress={() => confirmRemove(passkey.id)}
                      />
                    </View>
                  );
                })}
              </View>
            )}
            {passkeysAvailable() ? (
              <Pressable
                onPress={() => add.mutate()}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel={t("account.passkeys.add")}
                accessibilityState={{ disabled: busy, busy: add.isPending }}
                style={({ pressed }) => [
                  s.add,
                  busy && !add.isPending && s.dimmed,
                  pressed && s.pressed,
                ]}
              >
                {add.isPending ? (
                  <ActivityIndicator color="#000000" />
                ) : (
                  <Text style={s.addLabel}>{t("account.passkeys.add")}</Text>
                )}
              </Pressable>
            ) : (
              <Text style={s.quiet}>{t("account.passkeys.unavailable")}</Text>
            )}
            {notice ? (
              <Text style={s.notice} accessibilityRole="alert">
                {notice}
              </Text>
            ) : null}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function Pill({
  label,
  accessibilityLabel,
  disabled = false,
  onPress,
}: {
  label: string;
  accessibilityLabel?: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        s.pill,
        disabled && s.dimmed,
        pressed && s.pressed,
      ]}
    >
      <Text style={s.pillText}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: D.bg },
  content: { paddingHorizontal: 20, paddingTop: 16 },
  intro: {
    ...sf.regular,
    fontSize: 15,
    lineHeight: 21,
    color: P.quiet,
    marginBottom: 12,
  },
  loading: { marginTop: 24 },
  group: { gap: 16 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 16,
  },
  divider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: DigestHair.cardBorder,
  },
  tile: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: DigestHair.tabActivePill,
    alignItems: "center",
    justifyContent: "center",
  },
  body: { flex: 1 },
  name: { ...sf.semibold, fontSize: 16, color: P.inkOnNight },
  added: { ...sf.medium, fontSize: 13, color: P.quiet, marginTop: 2 },
  pill: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: 9999,
    borderWidth: 1,
    borderColor: "#636366",
    alignItems: "center",
    justifyContent: "center",
  },
  pillText: { ...sf.semibold, fontSize: 15, color: P.inkOnNight },
  add: {
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  addLabel: {
    ...sf.semibold,
    fontSize: 17,
    color: "#000000",
    textAlign: "center",
  },
  quiet: { ...sf.regular, fontSize: 15, lineHeight: 21, color: P.quiet },
  notice: { ...sf.medium, fontSize: 15, lineHeight: 21, color: P.inkOnNight },
  pressed: { opacity: 0.8, transform: [{ scale: 0.985 }] },
  dimmed: { opacity: 0.45 },
});
