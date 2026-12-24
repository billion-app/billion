/** The reader's own profile, laid out like a Threads profile. */
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import type { Me } from "./kit";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { trpc } from "~/utils/api";
import { ActivityRow } from "../debate/karma/ActivityRow";
import { activity } from "../debate/karma/profile-view";
import { D } from "../debate/kit";
import { Button, MyFace } from "./kit";

export function ProfilePage({
  me,
  onSignIn,
}: {
  me: Me | null;
  onSignIn: () => void;
}) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const [tab, setTab] = useState<"post" | "mind">("post");
  const profile = useQuery({
    ...trpc.debate.profile.queryOptions({ userId: me?.userId ?? "" }),
    enabled: !!me,
  });
  const data = profile.data && !profile.data.blockedByYou ? profile.data : null;
  const items = data
    ? activity(data.recent).filter((item) => item.type === tab)
    : [];

  return (
    <View>
      <View style={s.identity}>
        <Text style={s.name} accessibilityRole="header">
          {me ? me.name : t("debatesTab.yourProfile")}
        </Text>
        <MyFace me={me} size={72} />
      </View>
      {!me ? (
        <View style={s.signedOut}>
          <Text style={s.grey}>{t("debatesTab.profileWhy")}</Text>
          <Button label={t("debatesTab.signIn")} onPress={onSignIn} solid />
        </View>
      ) : (
        <>
          <View style={s.buttons}>
            <Button
              grow
              label={t("debatesTab.editProfile")}
              onPress={() => router.push("/settings/public-profile")}
            />
            <Button
              grow
              label={t("debatesTab.record")}
              onPress={() =>
                router.push({
                  pathname: "/debate/profile/[userId]",
                  params: { userId: me.userId },
                })
              }
            />
          </View>
          <View style={s.tabs} accessibilityRole="tablist">
            {(["post", "mind"] as const).map((key) => (
              <Pressable
                key={key}
                onPress={() => setTab(key)}
                style={[s.tab, tab === key && s.tabOn]}
                accessibilityRole="tab"
                accessibilityState={{ selected: tab === key }}
              >
                <Text style={[s.tabText, tab === key && s.tabTextOn]}>
                  {t(
                    key === "post"
                      ? "debatesTab.posts"
                      : "debatesTab.mindChanges",
                  )}
                </Text>
              </Pressable>
            ))}
          </View>
          <View style={s.list}>
            {items.map((item) => (
              <ActivityRow key={item.key} item={item} name={me.name} isYou />
            ))}
            {data && !items.length ? (
              <Text style={s.empty}>{t("debatesTab.noPosts")}</Text>
            ) : null}
          </View>
        </>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  identity: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  name: {
    flex: 1,
    color: D.text,
    fontSize: 26,
    fontWeight: "700",
    letterSpacing: -0.4,
  },
  signedOut: { padding: 16, gap: 14, alignItems: "flex-start" },
  grey: { color: D.muted, fontSize: 15, lineHeight: 21 },
  buttons: { flexDirection: "row", gap: 10, paddingHorizontal: 16 },
  tabs: {
    flexDirection: "row",
    marginTop: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.hair,
  },
  tab: {
    flex: 1,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    borderBottomWidth: 1.5,
    borderBottomColor: "transparent",
  },
  tabOn: { borderBottomColor: D.text },
  tabText: { color: D.muted, fontSize: 15, fontWeight: "600" },
  tabTextOn: { color: D.text },
  list: { paddingHorizontal: 16 },
  empty: { color: D.muted, fontSize: 15, textAlign: "center", padding: 32 },
});
