/**
 * Pieces every debate screen uses: the nav bar, avatars, pill buttons, the
 * grey link lines, ages, and the loading, empty, error and offline states.
 */
import type { ReactNode } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNetworkState } from "expo-network";
import { useRouter } from "expo-router";

import type { Framework, PostKind } from "@acme/validators";

import type { Age } from "./model/format";
import type { AppStringKey } from "~/i18n/app-strings";
import type { RouterOutputs } from "~/utils/api";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import {
  D,
  DebateSymbol,
  fadeIn,
  haptic,
  PressScale,
  SkeletonBlock,
  SYMBOL,
  VERB,
} from "./kit";
import { ageOf, initials } from "./model/format";
import { LOAD_FAILURE_COPY, loadFailure } from "./model/problems";

export type Author = RouterOutputs["debate"]["thread"]["post"]["author"];

export const M = 20;

/** The name a reader sees: "You" for their own posts. */
export function useAuthorName() {
  const { t } = useAppTranslation();
  return (author: Author) =>
    author.kind === "deleted"
      ? t("debate.deletedAccount")
      : author.kind === "person" && author.isYou
        ? t("debate.you")
        : author.name;
}

export function useOffline() {
  const network = useNetworkState();
  return network.isConnected === false || network.isInternetReachable === false;
}

export function NavBar({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle?: string | null;
  right?: ReactNode;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useAppTranslation();
  return (
    <View style={[styles.nav, { paddingTop: insets.top }]}>
      <View style={styles.navRow}>
        <Pressable
          onPress={() => router.back()}
          style={styles.iconButton}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={t("debate.back")}
        >
          <DebateSymbol name={SYMBOL.back} size={20} weight="semibold" />
        </Pressable>
        <View style={styles.navTitle} accessibilityRole="header">
          <Text
            style={styles.navText}
            numberOfLines={2}
            maxFontSizeMultiplier={1.6}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text
              style={styles.navSub}
              numberOfLines={2}
              maxFontSizeMultiplier={1.6}
            >
              {subtitle}
            </Text>
          ) : null}
        </View>
        <View style={styles.navRight}>{right}</View>
      </View>
    </View>
  );
}

export function IconButton({
  symbol,
  label,
  onPress,
  badge,
}: {
  symbol: Parameters<typeof DebateSymbol>[0]["name"];
  label: string;
  onPress: () => void;
  badge?: number;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={styles.iconButton}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <DebateSymbol name={symbol} size={20} />
      {badge ? (
        <Animated.View entering={fadeIn} style={styles.badge}>
          <Text style={styles.badgeText} maxFontSizeMultiplier={1.2}>
            {badge > 99 ? "99+" : badge}
          </Text>
        </Animated.View>
      ) : null}
    </Pressable>
  );
}

/** A person's initials, an official guide's document tile, or nobody. */
export function Avatar({
  author,
  size = 36,
}: {
  author: Author;
  size?: number;
}) {
  const round = { width: size, height: size, borderRadius: size / 2 };
  if (author.kind === "official")
    return (
      <View
        style={[
          styles.tile,
          { width: size, height: size, borderRadius: size / 4 },
        ]}
      >
        <DebateSymbol name={SYMBOL.source} size={size / 2} color={D.text} />
      </View>
    );
  if (author.kind === "deleted")
    return (
      <View style={[styles.avatar, round, { backgroundColor: D.button }]}>
        <DebateSymbol
          name="person.fill.questionmark"
          size={size / 2.2}
          color={D.faint}
        />
      </View>
    );
  return (
    <View
      style={[styles.avatar, round]}
      accessibilityElementsHidden
      importantForAccessibility="no"
    >
      <Text
        style={[styles.initials, { fontSize: size * 0.36 }]}
        maxFontSizeMultiplier={1}
      >
        {initials(author.name)}
      </Text>
    </View>
  );
}

type PillTone = "plain" | "primary" | "live";

/** The one button shape: a neutral capsule. Colour marks what a post is, never a button. */
export function Pill({
  label,
  onPress,
  tone = "plain",
  dot,
  symbol,
  symbolNode,
  trailing,
  disabled,
  selected,
  accessibilityLabel,
  style,
}: {
  label: string;
  onPress: () => void;
  tone?: PillTone;
  dot?: PostKind;
  symbol?: Parameters<typeof DebateSymbol>[0]["name"];
  symbolNode?: ReactNode;
  /** After the label: a chevron that says the pill opens a choice. */
  trailing?: ReactNode;
  disabled?: boolean;
  /** One of a set of choices: drawn as `primary` when chosen. */
  selected?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  if (selected) tone = "primary";
  return (
    <PressScale
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{
        disabled: !!disabled,
        ...(selected === undefined ? {} : { selected }),
      }}
      style={[
        styles.pill,
        tone === "primary" && styles.pillPrimary,
        tone === "live" && styles.pillLive,
        disabled && styles.disabled,
        style,
      ]}
    >
      {dot ? (
        <View style={[styles.dot, { backgroundColor: VERB[dot].color }]} />
      ) : null}
      {symbol ? (
        <DebateSymbol
          name={symbol}
          size={14}
          color={tone === "primary" ? D.onAccent : D.text}
        />
      ) : null}
      {symbolNode}
      <Text
        style={[styles.pillText, tone === "primary" && { color: "#000" }]}
        maxFontSizeMultiplier={1.6}
      >
        {label}
      </Text>
      {trailing}
    </PressScale>
  );
}

export interface SegmentOption<T> {
  value: T;
  label: string;
  symbol?: Parameters<typeof DebateSymbol>[0]["name"];
  /** A colour that names the option (a side), shown whether chosen or not. */
  dot?: string;
}

/**
 * The one segmented control on debate screens: a dark track, and the chosen
 * segment filled white with black text (as Quote a source draws it).
 */
export function Segmented<T>({
  options,
  value,
  onChange,
  role = "tab",
  style,
}: {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** `tab` switches what's shown below; `radio` picks a value. */
  role?: "tab" | "radio";
  /** For the track: on a card, give it a darker background. */
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      style={[styles.segment, style]}
      accessibilityRole={role === "tab" ? "tablist" : "radiogroup"}
    >
      {options.map((option) => {
        const on = option.value === value;
        return (
          <Pressable
            key={option.label}
            onPress={() => {
              haptic.tap();
              onChange(option.value);
            }}
            style={[styles.segmentItem, on && styles.segmentOn]}
            accessibilityRole={role}
            accessibilityState={{ selected: on }}
          >
            {option.dot ? (
              <View style={[styles.dot, { backgroundColor: option.dot }]} />
            ) : null}
            {option.symbol ? (
              <DebateSymbol
                name={option.symbol}
                color={on ? D.onAccent : D.muted}
                size={15}
              />
            ) : null}
            <Text
              style={[styles.segmentText, on && styles.segmentTextOn]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
              maxFontSizeMultiplier={1.6}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A line that opens something: "3 changed their mind ›". */
export function LinkLine({
  children,
  onPress,
  accessibilityLabel,
  style,
}: {
  children: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const content = (
    <View style={[styles.linkLine, style]}>
      {children}
      {onPress ? (
        <DebateSymbol
          name={SYMBOL.chevron}
          size={11}
          weight="semibold"
          color={D.secondary}
          style={styles.lineChevron}
        />
      ) : null}
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable
      onPress={onPress}
      hitSlop={{ top: 8, bottom: 8 }}
      accessibilityRole="link"
      accessibilityLabel={accessibilityLabel}
    >
      {content}
    </Pressable>
  );
}

const AGE_SHORT: Record<Exclude<Age["unit"], "now">, AppStringKey> = {
  minutes: "debate.age.minutes",
  hours: "debate.age.hours",
  days: "debate.age.days",
  weeks: "debate.age.weeks",
};
const AGE_LONG: Record<Exclude<Age["unit"], "now">, AppStringKey> = {
  minutes: "debate.age.minutesLong",
  hours: "debate.age.hoursLong",
  days: "debate.age.daysLong",
  weeks: "debate.age.weeksLong",
};

export function AgeText({ when }: { when: Date }) {
  const { t } = useAppTranslation();
  const age = ageOf(new Date(when));
  const short =
    age.unit === "now"
      ? t("debate.age.now")
      : t(AGE_SHORT[age.unit], { count: age.count });
  const long =
    age.unit === "now"
      ? t("debate.age.now")
      : t(AGE_LONG[age.unit], { count: age.count });
  return (
    <Text
      style={styles.meta}
      accessibilityLabel={long}
      maxFontSizeMultiplier={1.6}
    >
      {short}
    </Text>
  );
}

export const FRAMEWORK_NAME: Record<Framework, AppStringKey> = {
  consequences: "debate.framework.consequences",
  rights: "debate.framework.rights",
  fairness: "debate.framework.fairness",
  character: "debate.framework.character",
  faith: "debate.framework.faith",
};

/**
 * A small outlined capsule for a secondary action that goes somewhere:
 * "Reasoning from: Consequences ›", "See its 4 steps ›", "Open the page ›".
 */
export function Chip({
  label,
  symbol,
  symbolColor = D.secondary,
  trailingSymbol = SYMBOL.chevron,
  onPress,
  accessibilityLabel,
  style,
}: {
  label: string;
  symbol?: Parameters<typeof DebateSymbol>[0]["name"];
  symbolColor?: string;
  /** › opens something; ⌄ and ⌃ unfold and fold in place. */
  trailingSymbol?: Parameters<typeof DebateSymbol>[0]["name"];
  onPress: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <PressScale
      onPress={onPress}
      style={[styles.chip, style]}
      hitSlop={{ top: 6, bottom: 6 }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
    >
      {symbol ? (
        <DebateSymbol name={symbol} size={13} color={symbolColor} />
      ) : null}
      <Text style={styles.chipText} maxFontSizeMultiplier={1.6}>
        {label}
      </Text>
      <DebateSymbol
        name={trailingSymbol}
        size={10}
        weight="semibold"
        color={D.secondary}
      />
    </PressScale>
  );
}

/** "Reasoning from: Consequences ›", opening that framework's own debate. */
export function FrameworkTag({ framework }: { framework: Framework }) {
  const router = useRouter();
  const { t } = useAppTranslation();
  return (
    <Chip
      symbol={SYMBOL.framework}
      label={t("debate.framework.reasoningFrom", {
        name: t(FRAMEWORK_NAME[framework]),
      })}
      style={styles.chipGap}
      onPress={() =>
        router.push({
          pathname: "/debate/framework/[framework]",
          params: { framework },
        })
      }
    />
  );
}

/* States. */

/** Rows of grey blocks shaped like the screen that is loading. */
export function Skeleton({
  shape,
}: {
  shape: "question" | "thread" | "steps" | "inbox" | "quote";
}) {
  const { t } = useAppTranslation();
  const row = (key: number, lines: number) => (
    <View key={key} style={styles.skeletonRow}>
      {shape === "steps" ? (
        <SkeletonBlock width={28} height={28} radius={14} />
      ) : (
        <SkeletonBlock width={36} height={36} radius={18} />
      )}
      <View style={{ flex: 1, gap: 8 }}>
        <SkeletonBlock width="40%" />
        {Array.from({ length: lines }, (_, i) => (
          <SkeletonBlock key={i} width={i === lines - 1 ? "70%" : "100%"} />
        ))}
      </View>
    </View>
  );
  return (
    <View
      accessibilityLabel={t("debate.loading")}
      accessible
      accessibilityRole="progressbar"
    >
      {shape === "question" ? (
        <View style={{ padding: M, gap: 10 }}>
          <SkeletonBlock width="85%" height={24} />
          <SkeletonBlock width="55%" height={24} />
        </View>
      ) : null}
      {shape === "quote" ? (
        <View style={{ gap: 8 }}>
          <SkeletonBlock width="40%" />
          <SkeletonBlock width="100%" />
          <SkeletonBlock width="80%" />
        </View>
      ) : (
        [3, 2, 3, 2].map((lines, i) => row(i, lines))
      )}
    </View>
  );
}

/**
 * Holds a state block a little above the middle of the space it has (about
 * 40% from the top), where the eye lands, instead of pinned under the header.
 */
function OpticalCenter({ children }: { children: ReactNode }) {
  return (
    <View style={styles.optical}>
      <View style={{ flex: 2 }} />
      {children}
      <View style={{ flex: 3 }} />
    </View>
  );
}

/** What's missing and why. Lists give it `flexGrow: 1` so it can centre. */
export function EmptyState({
  title,
  body,
  children,
  under,
}: {
  title: string;
  body?: string;
  /** An action under the words. */
  children?: ReactNode;
  /**
   * Under a post rather than filling a screen: it sits just below what it
   * describes, so a long post can't push it under the verb bar.
   */
  under?: boolean;
}) {
  const content = (
    <Animated.View
      entering={fadeIn}
      style={[styles.empty, under && styles.emptyUnder]}
    >
      <Text style={styles.emptyTitle}>{title}</Text>
      {body ? <Text style={styles.emptyBody}>{body}</Text> : null}
      {children}
    </Animated.View>
  );
  return under ? content : <OpticalCenter>{content}</OpticalCenter>;
}

/** The one retry button on every debate screen. */
export function RetryButton({ onPress }: { onPress: () => void }) {
  const { t } = useAppTranslation();
  return (
    <Pill
      label={t("debate.retry")}
      symbol="arrow.clockwise"
      onPress={onPress}
      style={styles.centered}
    />
  );
}

const AUTO_RETRY_MS = 15_000;

/**
 * A failed load: what happened and the one thing to do about it. Something
 * that's gone offers Go back; anything else offers Try again, and retries by
 * itself when the network returns or, if Billion was unreachable, every 15s.
 */
export function ErrorState({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry: () => void;
}) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const offline = useOffline();
  const failure = loadFailure(error, offline);
  const wasOffline = useRef(offline);
  useEffect(() => {
    if (wasOffline.current && !offline) onRetry();
    wasOffline.current = offline;
  }, [offline, onRetry]);
  useEffect(() => {
    if (failure !== "unreachable") return;
    const id = setInterval(onRetry, AUTO_RETRY_MS);
    return () => clearInterval(id);
  }, [failure, onRetry]);
  return (
    <OpticalCenter>
      <Animated.View
        entering={fadeIn}
        style={styles.empty}
        accessibilityLiveRegion="polite"
      >
        <DebateSymbol
          name={
            failure === "offline"
              ? SYMBOL.offline
              : failure === "unreachable"
                ? SYMBOL.unreachable
                : SYMBOL.error
          }
          size={28}
          color={D.muted}
        />
        <Text style={styles.emptyTitle}>{t(LOAD_FAILURE_COPY[failure])}</Text>
        {failure === "notFound" ? (
          <Pill
            label={t("debate.goBack")}
            symbol={SYMBOL.back}
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace("/")
            }
            style={styles.centered}
          />
        ) : (
          <RetryButton onPress={onRetry} />
        )}
      </Animated.View>
    </OpticalCenter>
  );
}

/**
 * Fades a screen's content in when it replaces the skeleton, so loading
 * cross-fades instead of cutting. Content that was already cached shows at once.
 */
export function useCrossFade(hasData: boolean) {
  const [loadedLate] = useState(!hasData);
  return loadedLate ? fadeIn : undefined;
}

/** A thin line under the nav bar while the phone has no connection. */
export function OfflineBanner() {
  const offline = useOffline();
  const { t } = useAppTranslation();
  if (!offline) return null;
  return (
    <Animated.View
      entering={fadeIn}
      style={styles.offline}
      accessibilityLiveRegion="polite"
    >
      <DebateSymbol name={SYMBOL.offline} size={13} color={D.muted} />
      <Text style={styles.offlineText}>{t("debate.problem.offline")}</Text>
    </Animated.View>
  );
}

export const styles = StyleSheet.create({
  nav: {
    backgroundColor: D.bg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.hair,
  },
  navRow: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 6,
  },
  navTitle: { flex: 1, alignItems: "center", paddingHorizontal: 4 },
  navText: {
    color: D.text,
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
  },
  navSub: { color: D.muted, fontSize: 13, marginTop: 1, textAlign: "center" },
  navRight: { minWidth: 44, flexDirection: "row", justifyContent: "flex-end" },
  iconButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: 5,
    right: 3,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: D.text,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: { color: "#000", fontSize: 11, fontWeight: "700" },
  avatar: {
    backgroundColor: "#48484C",
    alignItems: "center",
    justifyContent: "center",
  },
  initials: { color: "#FFFFFF", fontWeight: "600" },
  tile: {
    backgroundColor: D.button,
    alignItems: "center",
    justifyContent: "center",
  },
  pill: {
    minHeight: 34,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 17,
    backgroundColor: D.button,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    alignSelf: "flex-start",
  },
  pillPrimary: { backgroundColor: D.text },
  pillLive: {
    backgroundColor: "#3A3A3C",
    borderWidth: 1.5,
    borderColor: D.text,
  },
  pillText: { color: D.text, fontSize: 14, fontWeight: "600" },
  disabled: { opacity: 0.4 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  segment: {
    flexDirection: "row",
    padding: 3,
    borderRadius: 12,
    backgroundColor: D.card,
  },
  segmentItem: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    minHeight: 40,
    paddingHorizontal: 8,
    borderRadius: 9,
  },
  segmentOn: { backgroundColor: D.text },
  segmentText: {
    flexShrink: 1,
    color: D.muted,
    fontSize: 15,
    fontWeight: "500",
  },
  segmentTextOn: { color: D.onAccent, fontWeight: "600" },
  linkLine: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    paddingVertical: 3,
  },
  meta: { color: D.muted, fontSize: 13 },
  lineChevron: { marginLeft: 4 },
  chip: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 32,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#3A3A3C",
  },
  chipText: { color: D.text, fontSize: 14, flexShrink: 1 },
  chipGap: { marginTop: 10 },
  skeletonRow: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: M,
    paddingVertical: 16,
  },
  optical: { flexGrow: 1, minHeight: 280 },
  empty: {
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 32,
    paddingVertical: 40,
  },
  emptyUnder: { paddingTop: 36, paddingBottom: 24 },
  centered: { alignSelf: "center" },
  emptyTitle: {
    color: D.text,
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
  },
  emptyBody: {
    color: D.muted,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  offline: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 6,
    backgroundColor: D.card,
  },
  offlineText: { color: D.muted, fontSize: 13 },
  hair: { height: StyleSheet.hairlineWidth, backgroundColor: D.hair },
});

/**
 * Which ids arrived after the list first loaded, so only new rows animate in
 * and a list people open often never staggers.
 */
export function useArrivals(ids: readonly string[] | undefined) {
  const [seen, setSeen] = useState<{
    known: ReadonlySet<string> | null;
    arrived: readonly string[];
  }>({ known: null, arrived: [] });
  if (ids) {
    const fresh = seen.known ? ids.filter((id) => !seen.known?.has(id)) : [];
    if (!seen.known || fresh.length)
      setSeen({
        known: new Set([...(seen.known ?? []), ...ids]),
        arrived: [...seen.arrived, ...fresh],
      });
  }
  return {
    isNew: (id: string) => seen.arrived.includes(id),
    latest: seen.arrived[seen.arrived.length - 1] ?? null,
  };
}
