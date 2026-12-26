/**
 * The reader's own profile, laid out like a Threads profile, with everything
 * their record counts on one screen. Nothing here compares them with anyone.
 */
import type { ComponentProps } from "react";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import type { Skill } from "@acme/validators";
import { SKILLS } from "@acme/validators";

import type { Activity } from "../debate/karma/profile-view";
import type { Me } from "./kit";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { trpc } from "~/utils/api";
import { Age } from "../debate/karma/parts";
import { activity, frameworkRows } from "../debate/karma/profile-view";
import { D, DebateSymbol, haptic, VERB } from "../debate/kit";
import { Button, MyFace } from "./kit";

const COUNTS = ["mindsChanged", "ownMindChanges", "wellArgued"] as const;

const SKILL_SYMBOL: Record<Skill, ComponentProps<typeof DebateSymbol>["name"]> =
  {
    answer_the_point: "scope",
    check_the_source: "doc.text.magnifyingglass",
    find_the_missing_step: "puzzlepiece",
    facts_or_values: "arrow.left.arrow.right",
    describe_fairly: "person.2",
  };

/** Brightest is most cited. */
const SHARE_TONE = [D.text, D.secondary, D.faint, "#48484A", "#3A3A3C"];

export function ProfilePage({
  me,
  onSignIn,
}: {
  me: Me | null;
  onSignIn: () => void;
}) {
  const { t, formatNumber } = useAppTranslation();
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
  const openRecord = () => {
    if (!me) return;
    haptic.tap();
    router.push({
      pathname: "/debate/profile/[userId]",
      params: { userId: me.userId },
    });
  };
  const frameworks = frameworkRows(data?.frameworks ?? null);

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
          {data ? (
            <>
              <Pressable
                onPress={openRecord}
                style={({ pressed }) => [s.stats, pressed && s.pressed]}
                accessibilityRole="button"
                accessibilityHint={t("karma.profile.karmaHint")}
              >
                <Stat
                  value={formatNumber(data.stats.karma ?? 0)}
                  label={t("karma.profile.karma")}
                />
                {COUNTS.map((stat) => {
                  const value = data.stats[stat] ?? 0;
                  return (
                    <Stat
                      key={stat}
                      value={formatNumber(value)}
                      label={t(`karma.profile.count.${stat}`, {
                        count: value,
                      })}
                      accent={stat === "mindsChanged" && value > 0}
                    />
                  );
                })}
              </Pressable>

              <Text style={s.heading}>
                {t("karma.profile.skillsProgress", {
                  count: data.skillsPassed.length,
                })}
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={s.skills}
              >
                {SKILLS.map((skill) => {
                  const passed = data.skillsPassed.includes(skill);
                  const name = t(`karma.profile.skillName.${skill}`);
                  return (
                    <View
                      key={skill}
                      style={[s.skill, !passed && s.notYet]}
                      accessible
                      accessibilityLabel={t(
                        passed
                          ? "karma.profile.skill.passed"
                          : "karma.profile.skill.notYet",
                        { skill: name },
                      )}
                    >
                      <DebateSymbol
                        name={SKILL_SYMBOL[skill]}
                        size={15}
                        color={passed ? D.accent : D.muted}
                      />
                      <Text style={s.skillName} maxFontSizeMultiplier={1.6}>
                        {name}
                      </Text>
                    </View>
                  );
                })}
              </ScrollView>

              {frameworks.length ? (
                <View style={s.block}>
                  <Text style={[s.heading, s.flush]}>
                    {t("karma.profile.frameworksYours")}
                  </Text>
                  <View style={s.bar} accessibilityElementsHidden>
                    {frameworks.map(({ framework, posts }, i) => (
                      <View
                        key={framework}
                        style={{ flex: posts, backgroundColor: SHARE_TONE[i] }}
                      />
                    ))}
                  </View>
                  <View style={s.legend}>
                    {frameworks.map(({ framework, posts }, i) => (
                      <Pressable
                        key={framework}
                        onPress={() =>
                          router.push({
                            pathname: "/debate/framework/[framework]",
                            params: { framework },
                          })
                        }
                        style={s.key}
                        hitSlop={8}
                        accessibilityRole="link"
                        accessibilityLabel={`${t(`karma.framework.${framework}`)}, ${t("karma.profile.frameworkPosts", { count: posts })}`}
                      >
                        <View
                          style={[s.dot, { backgroundColor: SHARE_TONE[i] }]}
                        />
                        <Text style={s.keyName} maxFontSizeMultiplier={1.6}>
                          {t(`karma.framework.${framework}`)}{" "}
                          <Text style={s.keyCount}>{posts}</Text>
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : null}
            </>
          ) : null}

          <View style={s.buttons}>
            <Button
              grow
              label={t("debatesTab.editProfile")}
              onPress={() => router.push("/settings/public-profile")}
            />
            <Button grow label={t("debatesTab.record")} onPress={openRecord} />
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
          {items.map((item) => (
            <Recent key={item.key} item={item} />
          ))}
          {data && !items.length ? (
            <Text style={s.empty}>{t("debatesTab.noPosts")}</Text>
          ) : null}
        </>
      )}
    </View>
  );
}

function Stat({
  value,
  label,
  accent,
}: {
  value: string;
  label: string;
  accent?: boolean;
}) {
  return (
    <View style={s.stat} accessible accessibilityLabel={`${value} ${label}`}>
      <Text
        style={[s.value, accent && { color: D.accent }]}
        maxFontSizeMultiplier={1.4}
      >
        {value}
      </Text>
      <Text style={s.label} maxFontSizeMultiplier={1.4}>
        {label}
      </Text>
    </View>
  );
}

/** One post or mind change: what you did, where, and your words. */
function Recent({ item }: { item: Activity }) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const verb =
    item.type === "post"
      ? t(`karma.profile.you.${item.kind}`)
      : t("karma.profile.youMindChanged");
  const text =
    item.type === "post" ? item.excerpt : (item.note?.trim() ?? item.excerpt);
  return (
    <Pressable
      onPress={() =>
        router.push({
          pathname: "/debate/post/[postId]",
          params: { postId: item.type === "post" ? item.id : item.postId },
        })
      }
      style={({ pressed }) => [s.recent, pressed && s.pressed]}
      accessibilityRole="link"
    >
      <View style={s.recentHead}>
        <Text style={s.where} numberOfLines={1} maxFontSizeMultiplier={1.6}>
          <Text
            style={[
              s.verb,
              { color: item.type === "post" ? VERB[item.kind].color : D.text },
            ]}
          >
            {t("karma.you")} {verb}
          </Text>
          {"  "}
          {item.debateQuestion}
        </Text>
        <Age date={item.createdAt} />
      </View>
      <Text style={s.words} numberOfLines={3} maxFontSizeMultiplier={1.8}>
        {text}
      </Text>
    </Pressable>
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
  pressed: { opacity: 0.6 },
  stats: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
  },
  stat: { flex: 1, gap: 2 },
  value: { color: D.name, fontSize: 24, fontWeight: "700" },
  label: { color: D.muted, fontSize: 13, lineHeight: 17 },
  block: { paddingHorizontal: 16 },
  heading: {
    color: D.muted,
    fontSize: 14,
    marginTop: 24,
    marginBottom: 10,
    paddingHorizontal: 16,
  },
  flush: { paddingHorizontal: 0 },
  skills: { gap: 8, paddingHorizontal: 16 },
  skill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: D.hair,
  },
  notYet: { opacity: 0.45 },
  skillName: { color: D.text, fontSize: 14, fontWeight: "500" },
  bar: {
    flexDirection: "row",
    height: 6,
    borderRadius: 3,
    overflow: "hidden",
    gap: 2,
  },
  legend: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 16,
    rowGap: 8,
    marginTop: 10,
  },
  key: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  keyName: { color: D.text, fontSize: 14 },
  keyCount: { color: D.muted },
  buttons: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 16,
    marginTop: 24,
  },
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
  recent: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 4,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.hair,
  },
  recentHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  where: { flex: 1, color: D.muted, fontSize: 14 },
  words: { color: D.text, fontSize: 15, lineHeight: 21 },
  verb: { fontWeight: "600" },
  empty: { color: D.muted, fontSize: 15, textAlign: "center", padding: 32 },
});
