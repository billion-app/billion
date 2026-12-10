/**
 * The parts of a debate profile: who it is, the skills they passed, and one
 * tile for each count they can choose to show. The profile and the
 * public-profile settings both draw these, so the settings preview is the
 * profile. Nothing here compares one person with another.
 */
import type { ReactElement, ReactNode } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import { useEffect, useState } from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, {
  FadeIn,
  FadeInDown,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { useRouter } from "expo-router";

import type { Framework, ProfileStat, Skill } from "@acme/validators";
import { KARMA_POINTS, SKILLS } from "@acme/validators";

import type { ProfileStats } from "./profile-view";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import {
  D,
  DebateSymbol,
  DURATION,
  EASE_OUT,
  enterRow,
  exitRow,
  haptic,
  listLayout,
  PressScale,
  SYMBOL,
} from "../kit";
import { Initials } from "./parts";
import { countTiles, frameworkRows } from "./profile-view";
import { RollUp } from "./RollUp";

type SymbolName = Parameters<typeof DebateSymbol>[0]["name"];

export const TILE_RADIUS = 22;
const GAP = 10;

/** Whether a tile's count is shown to others, drawn in its corner. */
export type TileMarker = "shown" | "hidden";

const MARKER_SYMBOL: Record<TileMarker, SymbolName> = {
  shown: "eye",
  hidden: "eye.slash",
};

/** How long after the first tile each later part starts to arrive. */
const ARRIVE_MS = {
  karma: 0,
  lead: 70,
  rest: 120,
  frameworks: 160,
  skills: 260,
} as const;

/**
 * Past this text size a row of two things leaves each about a dozen
 * characters a line, so rows stack into columns instead.
 */
function useLargeText() {
  return useWindowDimensions().fontScale > 1.3;
}

/** A part rising into place on the profile's first open. */
function useArrive(play: boolean) {
  const reduce = useReducedMotion();
  return (delay: number, travel: number) => {
    if (!play) return undefined;
    if (reduce)
      return FadeIn.duration(DURATION.enter).reduceMotion(ReduceMotion.Never);
    return FadeInDown.withInitialValues({
      opacity: 0,
      transform: [{ translateY: travel }],
    })
      .delay(delay)
      .duration(420)
      .easing(EASE_OUT);
  };
}

function Tile({
  accent = false,
  marker,
  style,
  children,
}: {
  accent?: boolean;
  marker?: TileMarker;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  return (
    <View style={[styles.tile, accent && styles.tileAccent, style]}>
      {children}
      {marker ? (
        <DebateSymbol
          name={MARKER_SYMBOL[marker]}
          size={15}
          color={accent ? D.onAccent : D.muted}
          style={styles.marker}
        />
      ) : null}
    </View>
  );
}

const SKILL_SYMBOL: Record<Skill, SymbolName> = {
  answer_the_point: "scope",
  check_the_source: "doc.text.magnifyingglass",
  find_the_missing_step: "puzzlepiece",
  facts_or_values: "arrow.left.arrow.right",
  describe_fairly: "person.2",
};

function SkillBadge({
  skill,
  passed,
  picked,
  lightAfter,
  onPress,
}: {
  skill: Skill;
  passed: boolean;
  picked: boolean;
  /** Milliseconds before this badge lights, or null to start lit. */
  lightAfter: number | null;
  onPress: () => void;
}) {
  const { t } = useAppTranslation();
  const lit = useSharedValue(passed && lightAfter === null ? 1 : 0);
  useEffect(() => {
    lit.value = withDelay(
      lightAfter ?? 0,
      withTiming(passed ? 1 : 0, {
        duration: DURATION.screen,
        easing: EASE_OUT,
        reduceMotion: ReduceMotion.System,
      }),
    );
  }, [passed, lit, lightAfter]);
  const glow = useAnimatedStyle(() => ({
    opacity: lit.value,
    transform: [{ scale: 0.8 + 0.2 * lit.value }],
  }));
  const name = t(`skillsCheck.skill.${skill}`);
  return (
    <PressScale
      style={[styles.badge, picked && styles.badgePicked]}
      scaleTo={0.9}
      hitSlop={4}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={t(
        passed ? "karma.profile.skill.passed" : "karma.profile.skill.notYet",
        { skill: name },
      )}
      accessibilityState={{ selected: picked }}
    >
      <DebateSymbol name={SKILL_SYMBOL[skill]} size={18} color={D.faint} />
      <Animated.View style={[styles.badgeLit, glow]}>
        <DebateSymbol
          name={SKILL_SYMBOL[skill]}
          size={18}
          weight="semibold"
          color={D.accent}
        />
      </Animated.View>
    </PressScale>
  );
}

/**
 * The five skills as badges that light up once passed. Tapping one names it
 * in the line below.
 */
export function SkillBadges({
  passed,
  passedAt,
  entrance = false,
}: {
  passed: readonly Skill[];
  /** When they finished the whole check, if they have. */
  passedAt: Date | null;
  entrance?: boolean;
}) {
  const { t, formatDate } = useAppTranslation();
  const caption = passedAt
    ? t("karma.profile.passed", {
        date: formatDate(
          passedAt,
          { month: "short", year: "numeric" },
          { calendar: false },
        ),
      })
    : t("karma.profile.skillsProgress", { count: passed.length });
  const [picked, setPicked] = useState<Skill | null>(null);
  const pickedLine = picked
    ? t(
        passed.includes(picked)
          ? "karma.profile.skill.passed"
          : "karma.profile.skill.notYet",
        { skill: t(`skillsCheck.skill.${picked}`) },
      )
    : null;
  return (
    <View style={styles.skills}>
      <View style={styles.badges}>
        {SKILLS.map((skill, i) => (
          <SkillBadge
            key={skill}
            skill={skill}
            passed={passed.includes(skill)}
            picked={picked === skill}
            lightAfter={entrance ? ARRIVE_MS.skills + i * 80 : null}
            onPress={() => setPicked(picked === skill ? null : skill)}
          />
        ))}
      </View>
      <Text style={styles.caption} accessibilityLiveRegion="polite">
        {pickedLine ?? caption}
      </Text>
    </View>
  );
}

/** The avatar and name, with room on the right for Edit or a lock. */
export function ProfileIdentity({
  name,
  right,
}: {
  name: string;
  right?: ReactNode;
}) {
  const largeText = useLargeText();
  const who = (
    <>
      <Initials name={name} size={60} />
      <Text
        style={styles.name}
        accessibilityRole="header"
        maxFontSizeMultiplier={1.6}
      >
        {name}
      </Text>
    </>
  );
  if (!largeText)
    return (
      <View style={styles.identity}>
        {who}
        {right}
      </View>
    );
  return (
    <View style={styles.identityStacked}>
      <View style={styles.identity}>{who}</View>
      {right}
    </View>
  );
}

const RULES = Object.keys(KARMA_POINTS) as (keyof typeof KARMA_POINTS)[];

function KarmaTile({
  value,
  marker,
  interactive,
  fromZero,
  spokenNote,
}: {
  value: number;
  marker?: TileMarker;
  interactive: boolean;
  fromZero: boolean;
  spokenNote?: string;
}) {
  const { t, formatNumber } = useAppTranslation();
  const [open, setOpen] = useState(false);
  const turn = useSharedValue(0);
  useEffect(() => {
    turn.value = withTiming(open ? 1 : 0, {
      duration: DURATION.small,
      easing: EASE_OUT,
    });
  }, [open, turn]);
  const chevron = useAnimatedStyle(() => ({
    transform: [{ rotate: `${turn.value * 180}deg` }],
  }));
  const spoken = [t("karma.profile.karmaSpoken", { count: value }), spokenNote]
    .filter(Boolean)
    .join(". ");
  const total = (
    <View style={styles.karmaRow}>
      <RollUp
        text={formatNumber(value)}
        size={72}
        color={D.text}
        fromZero={fromZero}
        delay={ARRIVE_MS.karma + 120}
      />
      <Text style={styles.karmaWord} maxFontSizeMultiplier={1.6}>
        {t("karma.profile.karma")}
      </Text>
      {interactive ? (
        <View style={styles.howPill}>
          <Text style={styles.howPillText} maxFontSizeMultiplier={1.6}>
            {t("karma.profile.howShort")}
          </Text>
          <Animated.View style={chevron}>
            <DebateSymbol
              name="chevron.down"
              color={D.secondary}
              size={11}
              weight="semibold"
            />
          </Animated.View>
        </View>
      ) : null}
    </View>
  );
  if (!interactive)
    return (
      <Tile marker={marker}>
        <View accessible accessibilityLabel={spoken}>
          {total}
        </View>
      </Tile>
    );
  return (
    <Tile marker={marker}>
      <PressScale
        scaleTo={0.98}
        onPress={() => {
          haptic.tap();
          setOpen((o) => !o);
        }}
        accessibilityRole="button"
        accessibilityLabel={spoken}
        accessibilityHint={t("karma.profile.karmaHint")}
        accessibilityState={{ expanded: open }}
      >
        {total}
      </PressScale>
      {open ? (
        <Animated.View
          entering={enterRow}
          exiting={exitRow}
          style={styles.how}
          accessibilityLiveRegion="polite"
        >
          <Text style={styles.howTitle} accessibilityRole="header">
            {t("karma.profile.howTitle")}
          </Text>
          {RULES.map((rule) => {
            const points = KARMA_POINTS[rule];
            const text = t(`karma.profile.earn.${rule}`);
            return (
              <View
                key={rule}
                style={styles.rule}
                accessible
                accessibilityLabel={`${text}: ${t("karma.profile.pointsSpoken", { count: points })}`}
              >
                <Text style={styles.ruleText}>{text}</Text>
                <Text style={styles.points}>
                  {t("karma.profile.points", { count: points })}
                </Text>
              </View>
            );
          })}
          <Text style={styles.howNote}>{t("karma.profile.howNote")}</Text>
        </Animated.View>
      ) : null}
    </Tile>
  );
}

function CountTile({
  stat,
  value,
  lead,
  tall,
  marker,
  fromZero,
  spokenNote,
}: {
  stat: Exclude<ProfileStat, "karma" | "frameworks">;
  value: number;
  /** Set in display type: the count this profile leads with. */
  lead: boolean;
  /** Stretched to the height of the column of tiles beside it. */
  tall: boolean;
  marker?: TileMarker;
  fromZero: boolean;
  spokenNote?: string;
}) {
  const { t, formatNumber } = useAppTranslation();
  const label = t(`karma.profile.count.${stat}`, { count: value });
  // A mind you changed is the moment to show off; nothing else gets the
  // accent, and a zero doesn't either.
  const accent = stat === "mindsChanged" && value > 0;
  const ink = accent ? D.onAccent : D.text;
  return (
    <Tile
      accent={accent}
      marker={marker}
      style={tall ? styles.tallTile : styles.countTile}
    >
      <View
        accessible
        accessibilityLabel={[`${value}, ${label}`, spokenNote]
          .filter(Boolean)
          .join(". ")}
        style={tall ? styles.tallBody : undefined}
      >
        {stat === "mindsChanged" ? (
          <DebateSymbol
            name={SYMBOL.mindChanged}
            size={lead ? 22 : 18}
            weight="semibold"
            color={accent ? D.onAccent : D.faint}
            style={tall ? styles.tallSymbol : styles.countSymbol}
          />
        ) : null}
        <RollUp
          text={formatNumber(value)}
          size={lead ? 60 : 32}
          color={ink}
          fromZero={fromZero}
          delay={lead ? ARRIVE_MS.lead + 120 : ARRIVE_MS.rest + 120}
        />
        <Text
          style={[
            styles.countLabel,
            lead && styles.leadLabel,
            accent && { color: D.onAccent },
          ]}
        >
          {label}
        </Text>
      </View>
    </Tile>
  );
}

/** Each framework's share of the bar is a step of grey: most cited is brightest. */
const SHARE_TONE = [D.text, D.secondary, D.faint, "#48484A", "#3A3A3C"];

function FrameworksTile({
  frameworks,
  title,
  marker,
  interactive,
  grow,
  spokenNote,
}: {
  frameworks: Partial<Record<Framework, number>>;
  title: string;
  marker?: TileMarker;
  interactive: boolean;
  /** The bar draws itself from the left on first open. */
  grow: boolean;
  spokenNote?: string;
}) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const largeText = useLargeText();
  const rows = frameworkRows(frameworks);
  const drawn = useSharedValue(grow ? 0 : 1);
  useEffect(() => {
    drawn.value = withDelay(
      ARRIVE_MS.frameworks + 160,
      withTiming(1, {
        duration: 620,
        easing: EASE_OUT,
        reduceMotion: ReduceMotion.System,
      }),
    );
  }, [drawn]);
  const bar = useAnimatedStyle(() => ({
    transform: [{ scaleX: drawn.value }],
  }));
  return (
    <Tile marker={marker}>
      <Text
        style={styles.tileTitle}
        accessibilityRole="header"
        accessibilityLabel={[title, spokenNote].filter(Boolean).join(". ")}
      >
        {title}
      </Text>
      {rows.length === 0 ? (
        <Text style={styles.none}>{t("karma.profile.frameworksNone")}</Text>
      ) : (
        <>
          <Animated.View
            style={[styles.bar, bar]}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            {rows.map(({ framework, posts }, i) => (
              <View
                key={framework}
                style={{ flex: posts, backgroundColor: SHARE_TONE[i] }}
              />
            ))}
          </Animated.View>
          <View style={styles.frameworkRows}>
            {rows.map(({ framework, posts }, i) => {
              const label = t(`karma.framework.${framework}`);
              const count = t("karma.profile.frameworkPosts", { count: posts });
              const row = (
                <>
                  <View
                    style={[styles.swatch, { backgroundColor: SHARE_TONE[i] }]}
                  />
                  <View
                    style={
                      largeText ? styles.frameworkStacked : styles.frameworkPair
                    }
                  >
                    {/* One long word such as "Consequences" would break mid-word past this size. */}
                    <Text
                      style={styles.frameworkName}
                      maxFontSizeMultiplier={2.4}
                    >
                      {label}
                    </Text>
                    <Text style={styles.frameworkCount}>{count}</Text>
                  </View>
                </>
              );
              return interactive ? (
                <PressScale
                  key={framework}
                  style={styles.frameworkRow}
                  scaleTo={0.98}
                  onPress={() =>
                    router.push({
                      pathname: "/debate/framework/[framework]",
                      params: { framework },
                    })
                  }
                  accessibilityRole="link"
                  accessibilityLabel={`${label}, ${count}. ${t("karma.profile.frameworkOpen")}`}
                >
                  {row}
                  <DebateSymbol
                    name={SYMBOL.chevron}
                    size={12}
                    weight="semibold"
                    color={D.faint}
                  />
                </PressScale>
              ) : (
                <View
                  key={framework}
                  style={styles.frameworkRow}
                  accessible
                  accessibilityLabel={`${label}, ${count}`}
                >
                  {row}
                </View>
              );
            })}
          </View>
        </>
      )}
    </Tile>
  );
}

/**
 * The tiles for whichever counts are present, laid out the same way
 * everywhere: karma across the top, the counts in a row with minds changed
 * leading, the frameworks across the bottom.
 */
export function ProfileSections({
  stats,
  frameworks,
  frameworksTitle,
  entrance = false,
  interactive = true,
  marker,
  spokenNote,
  frame = (_stat, tile) => tile,
}: {
  stats: ProfileStats;
  frameworks: Partial<Record<Framework, number>> | null;
  frameworksTitle: string;
  /** Plays the first-open entrance: tiles rise in turn and numbers roll up. */
  entrance?: boolean;
  /** False where a tap means something else, as in the settings preview. */
  interactive?: boolean;
  marker?: (stat: ProfileStat) => TileMarker | undefined;
  /** Extra words a screen reader hears after a tile's own. */
  spokenNote?: (stat: ProfileStat) => string | undefined;
  /** Wraps each tile, as the settings preview does to make it a button. */
  frame?: (stat: ProfileStat, tile: ReactElement) => ReactElement;
}) {
  const stacked = useLargeText();
  const arrive = useArrive(entrance);
  const { lead, rest } = countTiles(stats);

  const sideBySide = !stacked && !lead;
  const count = (
    { stat, value }: ReturnType<typeof countTiles>["rest"][number],
    isLead: boolean,
  ) => (
    <View key={stat} style={sideBySide ? styles.slotEven : styles.slotGrow}>
      {frame(
        stat,
        <CountTile
          stat={stat}
          value={value}
          lead={stat === "mindsChanged" && !stacked}
          tall={isLead && !stacked}
          marker={marker?.(stat)}
          fromZero={entrance}
          spokenNote={spokenNote?.(stat)}
        />,
      )}
    </View>
  );

  return (
    <View style={styles.sections}>
      {stats.karma !== undefined ? (
        <Animated.View
          entering={arrive(ARRIVE_MS.karma, 16)}
          layout={listLayout}
        >
          {frame(
            "karma",
            <KarmaTile
              value={stats.karma}
              marker={marker?.("karma")}
              interactive={interactive}
              fromZero={entrance}
              spokenNote={spokenNote?.("karma")}
            />,
          )}
        </Animated.View>
      ) : null}
      {lead || rest.length > 0 ? (
        <Animated.View
          layout={listLayout}
          style={stacked ? styles.countColumn : styles.countRow}
        >
          {lead ? (
            <Animated.View
              entering={arrive(ARRIVE_MS.lead, 12)}
              style={stacked ? undefined : styles.leadSlot}
            >
              {count(lead, true)}
            </Animated.View>
          ) : null}
          <Animated.View
            entering={arrive(ARRIVE_MS.rest, 10)}
            style={
              stacked
                ? styles.countColumn
                : sideBySide
                  ? styles.restRow
                  : styles.restColumn
            }
          >
            {rest.map((item) => count(item, false))}
          </Animated.View>
        </Animated.View>
      ) : null}
      {frameworks ? (
        <Animated.View
          entering={arrive(ARRIVE_MS.frameworks, 8)}
          layout={listLayout}
        >
          {frame(
            "frameworks",
            <FrameworksTile
              frameworks={frameworks}
              title={frameworksTitle}
              marker={marker?.("frameworks")}
              interactive={interactive}
              grow={entrance}
              spokenNote={spokenNote?.("frameworks")}
            />,
          )}
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: "row", alignItems: "center", gap: 16 },
  identityStacked: { alignItems: "flex-start", gap: 12 },
  name: { flex: 1, color: D.text, fontSize: 26, fontWeight: "800" },
  skills: { marginTop: 16, gap: 10 },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  badge: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: D.card,
    alignItems: "center",
    justifyContent: "center",
  },
  badgePicked: { backgroundColor: D.button },
  badgeLit: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  caption: { color: D.muted, fontSize: 15, lineHeight: 20 },

  sections: { gap: GAP },
  tile: {
    flexGrow: 1,
    backgroundColor: D.card,
    borderRadius: TILE_RADIUS,
    padding: 16,
  },
  tileAccent: { backgroundColor: D.accent },
  marker: { position: "absolute", top: 14, right: 14 },
  tileTitle: { color: D.muted, fontSize: 15, lineHeight: 20, marginRight: 24 },

  karmaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "flex-end",
    columnGap: 8,
    rowGap: 4,
  },
  karmaWord: {
    color: D.muted,
    fontSize: 20,
    lineHeight: 26,
    marginBottom: 12,
  },
  howPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: D.button,
    marginLeft: "auto",
    marginBottom: 8,
  },
  howPillText: { color: D.secondary, fontSize: 15, fontWeight: "600" },
  how: {
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: D.hair,
    gap: 12,
  },
  howTitle: { color: D.text, fontSize: 16, fontWeight: "700" },
  rule: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  ruleText: { flex: 1, color: D.text, fontSize: 15, lineHeight: 20 },
  points: {
    color: D.accent,
    fontSize: 15,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  howNote: { color: D.muted, fontSize: 14, lineHeight: 19 },

  countRow: { flexDirection: "row", alignItems: "stretch", gap: GAP },
  countColumn: { gap: GAP },
  leadSlot: { flex: 1.15 },
  restColumn: { flexGrow: 1, flexBasis: 0, gap: GAP },
  restRow: { flex: 1, flexDirection: "row", gap: GAP },
  slotEven: { flex: 1 },
  slotGrow: { flexGrow: 1 },
  countTile: { justifyContent: "center" },
  tallTile: { minHeight: 172 },
  tallBody: { flexGrow: 1, justifyContent: "flex-end" },
  tallSymbol: { position: "absolute", top: 0, left: 0 },
  countSymbol: { marginBottom: 6 },
  countLabel: { color: D.muted, fontSize: 15, lineHeight: 20, marginTop: 2 },
  leadLabel: { fontSize: 17, lineHeight: 22, fontWeight: "600" },

  bar: {
    flexDirection: "row",
    height: 10,
    borderRadius: 5,
    overflow: "hidden",
    gap: 2,
    marginTop: 12,
    marginBottom: 6,
    transformOrigin: "left",
  },
  // The rows are 44pt for the finger; the last one's spare height would
  // otherwise read as extra padding under the tile.
  frameworkRows: { marginBottom: -8 },
  frameworkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 44,
  },
  swatch: { width: 10, height: 10, borderRadius: 5 },
  frameworkPair: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  frameworkStacked: { flex: 1, paddingVertical: 6 },
  frameworkName: { color: D.text, fontSize: 16 },
  frameworkCount: {
    color: D.secondary,
    fontSize: 16,
    fontVariant: ["tabular-nums"],
  },
  none: { color: D.muted, fontSize: 15, lineHeight: 20, marginTop: 8 },
});
