/**
 * Shared atoms for the How to Vote screen.
 *
 * These are the pieces the design spec calls out as reusable: the status chip
 * (icon + word + colour, in that order of importance), the fact row, the
 * location row, and the official-source footer.
 *
 * Status is never communicated by colour alone — every chip carries a word and
 * an icon so the screen survives greyscale, colour-blindness, and VoiceOver.
 */
import { Linking, StyleSheet, TouchableOpacity, View } from "react-native";

import type { PollingLocation } from "@acme/api";

import type { IconName } from "~/components/ui";
import type { OfficialSource } from "~/utils/voting";
import { Text } from "~/components/Themed";
import { Card, Icon } from "~/components/ui";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { colors, DigestPalette, hair, sf } from "~/styles";
import { formatCivicAddress } from "~/utils/voting";
import { describeVotingLocation } from "~/utils/voting-logistics";

/** Civic returns every county vote center under one address; cap each group. */
const COLLAPSED_COUNT = 3;

export interface MethodChip {
  label: string;
  tone: "urgent" | "neutral" | "negative";
  icon: IconName;
}

const TONE_COLOR: Record<MethodChip["tone"], string> = {
  urgent: colors.yellow[500],
  neutral: colors.textSecondary,
  negative: colors.red[500],
};

const TONE_BORDER: Record<MethodChip["tone"], string> = {
  urgent: "rgba(245,158,11,0.34)",
  neutral: hair[2],
  negative: "rgba(239,68,68,0.34)",
};

/* ---------- StatusChip ---------- */

export function StatusChip({ chip }: { chip: MethodChip }) {
  const color = TONE_COLOR[chip.tone];
  return (
    <View style={[s.chip, { borderColor: TONE_BORDER[chip.tone] }]}>
      <Icon name={chip.icon} size={11} color={color} />
      <Text style={[s.chipText, { color }]}>{chip.label}</Text>
    </View>
  );
}

/* ---------- FactRow — deadlines, requirements, registration ---------- */

export function FactRow({
  icon,
  iconColor = colors.textSecondary,
  label,
  value,
  action,
}: {
  icon: IconName;
  iconColor?: string;
  label: string;
  value?: string;
  action?: { label: string; onPress: () => void };
}) {
  return (
    <View style={s.factRow}>
      <Icon name={icon} size={15} color={iconColor} style={s.factIcon} />
      <View style={s.factBody}>
        <Text style={s.factLabel}>{label}</Text>
        {value ? <Text style={s.factValue}>{value}</Text> : null}
      </View>
      {action && (
        <TouchableOpacity
          onPress={action.onPress}
          hitSlop={10}
          activeOpacity={0.7}
        >
          <Text style={s.factAction}>{action.label}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

/* ---------- LocationRow ---------- */

/** Open the platform maps app with the location as a search query. */
export function openDirections(loc: PollingLocation) {
  const q = encodeURIComponent(
    [loc.name ?? loc.address.locationName, formatCivicAddress(loc.address)]
      .filter(Boolean)
      .join(" "),
  );
  void Linking.openURL(`https://maps.apple.com/?q=${q}`);
}

export function LocationRow({
  loc,
  accent,
}: {
  loc: PollingLocation;
  accent: string;
}) {
  const { t, language } = useAppTranslation();
  const { name, address, sources } = describeVotingLocation(loc, language);
  return (
    <View style={s.loc}>
      <View style={[s.locSpine, { backgroundColor: accent }]} />
      <View style={s.locBody}>
        <Text style={s.locName} numberOfLines={2}>
          {name}
        </Text>
        <Text style={s.locAddr}>{address}</Text>
        <View style={s.locHoursRow}>
          <Icon name="clock" size={12} color={colors.textSecondary} />
          <Text style={s.locHours}>
            {loc.pollingHours ?? t("howToVoteLookup.hoursMissing")}
          </Text>
        </View>
        {loc.notes ? <Text style={s.locNotes}>{loc.notes}</Text> : null}
        {sources.map((source, index) =>
          source.url ? (
            <LinkRow key={index} label={source.label} url={source.url} />
          ) : (
            <Text key={index} style={s.locNotes}>
              {source.label}
            </Text>
          ),
        )}
        <TouchableOpacity
          style={s.dirBtn}
          activeOpacity={0.8}
          hitSlop={8}
          onPress={() => openDirections(loc)}
          accessibilityRole="button"
          accessibilityLabel={t("howToVoteLookup.directionsA11y", { name })}
          accessibilityHint={t("howToVoteLookup.maps")}
        >
          <Icon name="pin" size={13} color={DigestPalette.spark} />
          <Text style={s.dirText}>{t("howToVoteLookup.directions")}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

/** A titled group of locations, collapsed to COLLAPSED_COUNT with a toggle. */
export function LocationList({
  locations,
  accent,
  expanded,
  onToggle,
}: {
  locations: PollingLocation[];
  accent: string;
  expanded: boolean;
  onToggle: () => void;
}) {
  const { t } = useAppTranslation();
  const overflow = locations.length - COLLAPSED_COUNT;
  const visible =
    expanded || overflow <= 0 ? locations : locations.slice(0, COLLAPSED_COUNT);

  return (
    <View style={s.locList}>
      {visible.map((loc, i) => (
        <LocationRow
          key={`${loc.name ?? "loc"}-${i}`}
          loc={loc}
          accent={accent}
        />
      ))}
      {overflow > 0 && (
        <TouchableOpacity
          onPress={onToggle}
          activeOpacity={0.7}
          style={s.showAll}
          accessibilityRole="button"
          accessibilityState={{ expanded }}
        >
          <Text style={s.showAllText}>
            {expanded
              ? t("howToVoteLookup.showFewer")
              : t("howToVoteLookup.showAll", { count: locations.length })}
          </Text>
          <Icon
            name={expanded ? "chevD" : "chevR"}
            size={14}
            color={DigestPalette.spark}
          />
        </TouchableOpacity>
      )}
    </View>
  );
}

/* ---------- LinkRow — an explicit, labelled hand-off out of the app ---------- */

export function LinkRow({
  label,
  url,
  onPress,
}: {
  label: string;
  url?: string;
  onPress?: () => void;
}) {
  const { t } = useAppTranslation();
  if (!url && !onPress) return null;
  return (
    <TouchableOpacity
      style={s.linkRow}
      activeOpacity={0.8}
      onPress={() => {
        if (onPress) return onPress();
        if (url) void Linking.openURL(url);
      }}
      accessibilityRole={onPress ? "button" : "link"}
      accessibilityLabel={label}
      accessibilityHint={
        url && !onPress ? t("common.opensInBrowser") : undefined
      }
    >
      <Text style={s.linkText}>{label}</Text>
      <Icon
        name={onPress ? "arrowRight" : "external"}
        size={18}
        color={DigestPalette.spark}
      />
    </TouchableOpacity>
  );
}

/* ---------- UnavailableNote — a named gap, never a silent one ---------- */

export function UnavailableNote({
  title,
  body,
}: {
  title: string;
  body: string;
}) {
  return (
    <View style={s.unavailable}>
      <Icon
        name="alert"
        size={15}
        color={colors.textSecondary}
        style={s.factIcon}
      />
      <View style={s.factBody}>
        <Text style={s.unavailableTitle}>{title}</Text>
        <Text style={s.unavailableBody}>{body}</Text>
      </View>
    </View>
  );
}

/* ---------- SourceFooter — the last card on every state ---------- */

export function SourceFooter({
  source,
  note,
}: {
  source?: OfficialSource;
  /** Overrides the default verification line (e.g. "Last checked …"). */
  note?: string;
}) {
  const { t } = useAppTranslation();
  return (
    <Card style={s.source}>
      <View style={s.sourceHead}>
        <Icon name="shield" size={15} color={colors.textSecondary} />
        <Text style={s.sourceKicker}>{t("howToVoteLookup.official")}</Text>
      </View>
      <Text style={s.sourceName}>
        {source?.name ?? t("howToVoteLookup.office")}
      </Text>
      <Text style={s.sourceVerified}>
        {note ?? t("howToVoteLookup.verify")}
      </Text>
      <LinkRow
        label={t("howToVoteLookup.officeSite")}
        url={source?.electionInfoUrl ?? source?.electionRulesUrl}
      />
      <LinkRow label={t("howToVoteLookup.findState")} url="https://vote.gov" />
    </Card>
  );
}

const s = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    minHeight: 22,
    alignSelf: "flex-start",
  },
  chipText: { ...sf.semibold, fontSize: 11 },

  factRow: { flexDirection: "row", alignItems: "flex-start", gap: 9 },
  factIcon: { marginTop: 2 },
  factBody: { flex: 1, minWidth: 0 },
  factLabel: {
    ...sf.semibold,
    fontSize: 16,
    lineHeight: 17,
    color: colors.white,
  },
  factValue: {
    ...sf.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
    marginTop: 1,
  },
  factAction: {
    ...sf.semibold,
    fontSize: 13,
    color: DigestPalette.spark,
    paddingLeft: 8,
  },

  locList: {
    gap: 0,
  },
  loc: {
    flexDirection: "row",
    gap: 14,
    paddingVertical: 18,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(255,255,255,0.16)",
  },
  locSpine: { width: 3, borderRadius: 2 },
  locBody: { flex: 1, minWidth: 0, gap: 3 },
  locName: {
    ...sf.semibold,
    fontSize: 16,
    lineHeight: 18,
    color: colors.white,
  },
  locAddr: {
    ...sf.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
  },
  locHoursRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  locHours: {
    flex: 1,
    ...sf.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
  },
  locNotes: {
    ...sf.regular,
    fontSize: 14,
    lineHeight: 20,
    color: "rgba(255,255,255,0.7)",
  },
  dirBtn: {
    marginTop: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 44,
    alignSelf: "flex-start",
  },
  dirText: {
    ...sf.semibold,
    fontSize: 12.5,
    color: DigestPalette.spark,
  },
  showAll: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    minHeight: 44,
    paddingHorizontal: 2,
  },
  showAllText: {
    ...sf.semibold,
    fontSize: 13,
    color: DigestPalette.spark,
  },

  linkRow: {
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(255,255,255,0.16)",
  },
  linkText: {
    flex: 1,
    ...sf.semibold,
    fontSize: 17,
    lineHeight: 22,
    color: colors.white,
  },

  unavailable: {
    flexDirection: "row",
    gap: 12,
    paddingVertical: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(255,255,255,0.16)",
  },
  unavailableTitle: {
    ...sf.semibold,
    fontSize: 16,
    lineHeight: 17,
    color: colors.white,
  },
  unavailableBody: {
    ...sf.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
    marginTop: 2,
  },

  source: {
    paddingBottom: 8,
  },
  sourceHead: { flexDirection: "row", alignItems: "center", gap: 9 },
  sourceKicker: {
    ...sf.bold,
    fontSize: 11,
    letterSpacing: 0.9,
    color: colors.textSecondary,
  },
  sourceName: {
    ...sf.semibold,
    fontSize: 16,
    lineHeight: 19,
    color: colors.white,
    marginTop: 10,
  },
  sourceVerified: {
    ...sf.regular,
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
    marginTop: 5,
  },
});
