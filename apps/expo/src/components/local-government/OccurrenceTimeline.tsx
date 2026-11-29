/**
 * Chronological timeline of every meeting at which a decision appeared.
 * Each occurrence can carry its own agenda number, action, tally and votes.
 * A pen line joins the meetings: a filled dot for one held, a ring for one
 * still ahead, a cross for one cancelled.
 */
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import type { DecisionDetail } from "~/utils/local-government";
import { ExternalLink } from "~/components/ExternalLink";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestPalette as P, sf, stoppedColor } from "~/styles";
import { inkBlob, inkNoise, inkStroke } from "~/utils/ink";
import {
  formatMeetingDateTime,
  groupVotesByOccurrence,
  occurrenceState,
  sortTimeline,
  voteAvailability,
  voteValueLabel,
} from "~/utils/local-government";

type Occurrence = DecisionDetail["occurrences"][number];

const RAIL = 18;
const DOT = 5.5;
const TOP = 9;

export function OccurrenceTimeline({
  occurrences,
  votes,
}: {
  occurrences: readonly Occurrence[];
  votes: DecisionDetail["votes"];
}) {
  const grouped = groupVotesByOccurrence(votes);
  const ordered = sortTimeline(occurrences);

  return (
    <View>
      {ordered.map((occurrence, index) => (
        <OccurrenceRow
          key={occurrence.id}
          occurrence={occurrence}
          isLast={index === ordered.length - 1}
          votes={grouped.get(occurrence.id) ?? []}
        />
      ))}
    </View>
  );
}

function Rail({
  seed,
  state,
  height,
  isLast,
}: {
  seed: string;
  state: ReturnType<typeof occurrenceState>;
  height: number;
  isLast: boolean;
}) {
  const noise = inkNoise(seed);
  const x = RAIL / 2;
  const mark = { x, y: TOP };
  return (
    <View
      style={s.rail}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={RAIL} height={Math.max(height, TOP * 2)}>
        {isLast ? null : (
          <Path
            d={inkStroke({ x, y: TOP + DOT + 3 }, { x, y: height }, noise, 2)}
            stroke={P.quiet}
            strokeOpacity={0.6}
            strokeWidth={1.6}
            strokeLinecap="round"
            fill="none"
          />
        )}
        {state === "cancelled" ? (
          <Path
            d={
              inkStroke(
                { x: x - 4.5, y: TOP - 4.5 },
                { x: x + 4.5, y: TOP + 4.5 },
                noise,
              ) +
              inkStroke(
                { x: x + 4.5, y: TOP - 4.5 },
                { x: x - 4.5, y: TOP + 4.5 },
                noise,
              )
            }
            stroke={stoppedColor}
            strokeWidth={2.4}
            strokeLinecap="round"
            fill="none"
          />
        ) : (
          <Path
            d={inkBlob(mark, DOT, noise)}
            fill={state === "held" ? P.spark : P.canvas}
            stroke={P.spark}
            strokeWidth={1.8}
          />
        )}
      </Svg>
    </View>
  );
}

function OccurrenceRow({
  occurrence,
  isLast,
  votes,
}: {
  occurrence: Occurrence;
  isLast: boolean;
  votes: DecisionDetail["votes"];
}) {
  const { t: tx, language } = useAppTranslation();
  const [height, setHeight] = useState(0);
  const availability = voteAvailability(occurrence, votes.length > 0, language);

  return (
    <View
      style={s.row}
      onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
    >
      <Rail
        seed={occurrence.id}
        state={occurrenceState(occurrence)}
        height={height}
        isLast={isLast}
      />

      <View style={[s.body, isLast && s.lastBody]}>
        <Text style={s.date}>
          {formatMeetingDateTime(occurrence.startsAt, language)}
          {occurrence.cancelled ? tx(" · Cancelled") : ""}
        </Text>
        <Text style={s.bodyName}>{occurrence.body}</Text>
        {occurrence.agendaNumber ? (
          <Text style={s.meta}>
            {tx("Agenda item {value1}", { value1: occurrence.agendaNumber })}
          </Text>
        ) : null}

        {occurrence.action ? (
          <View style={s.actionBox}>
            <Text style={s.actionLabel}>{tx("Action taken")}</Text>
            <Text style={s.actionText}>{occurrence.action}</Text>
            {occurrence.tally ? (
              <Text style={s.tally}>
                {tx("Result: {value1}", { value1: occurrence.tally })}
              </Text>
            ) : null}
          </View>
        ) : occurrence.proposedAction ? (
          <View style={s.actionBox}>
            <Text style={s.actionLabel}>{tx("Recommended action")}</Text>
            <Text style={s.actionText}>{occurrence.proposedAction}</Text>
          </View>
        ) : null}

        {availability.visible ? (
          <View style={s.actionBox}>
            <Text style={s.actionLabel}>{availability.headline}</Text>
            {votes.map((vote) => (
              <View
                key={`${vote.meetingItemId}-${vote.sort}`}
                style={s.voteRow}
              >
                <Text style={s.voteName} numberOfLines={1}>
                  {vote.personName}
                </Text>
                <Text style={s.voteValue}>
                  {voteValueLabel(vote.value, language)}
                </Text>
              </View>
            ))}
          </View>
        ) : (
          availability.detail && (
            <Text style={s.noVotes}>
              {availability.headline}. {availability.detail}
            </Text>
          )
        )}

        <View style={s.links}>
          {occurrence.agendaUrl ? (
            <ExternalLink href={occurrence.agendaUrl}>
              <Text style={s.link}>{tx("Meeting agenda")}</Text>
            </ExternalLink>
          ) : null}
          {occurrence.minutesUrl ? (
            <ExternalLink href={occurrence.minutesUrl}>
              <Text style={s.link}>{tx("Minutes")}</Text>
            </ExternalLink>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: "row" },
  rail: { width: RAIL },
  body: { flex: 1, paddingLeft: 12, paddingBottom: 24 },
  lastBody: { paddingBottom: 0 },
  date: { ...sf.semibold, fontSize: 15, color: P.inkOnNight },
  bodyName: {
    ...sf.medium,
    fontSize: 14,
    marginTop: 2,
    color: P.inkOnNight,
  },
  meta: { ...sf.regular, fontSize: 13, marginTop: 2, color: P.quiet },
  actionBox: {
    borderRadius: 12,
    padding: 12,
    marginTop: 10,
    gap: 4,
    backgroundColor: P.card,
  },
  actionLabel: {
    ...sf.semibold,
    fontSize: 12,
    color: P.quiet,
  },
  actionText: {
    ...sf.medium,
    fontSize: 14,
    lineHeight: 20,
    color: P.inkOnNight,
  },
  tally: {
    ...sf.semibold,
    fontSize: 13.5,
    marginTop: 2,
    color: P.inkOnNight,
  },
  voteRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  voteName: {
    ...sf.regular,
    fontSize: 13.5,
    flexShrink: 1,
    color: P.inkOnNight,
  },
  voteValue: { ...sf.semibold, fontSize: 13.5, color: P.inkOnNight },
  noVotes: {
    ...sf.regular,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 10,
    color: P.quiet,
  },
  links: { flexDirection: "row", gap: 16, marginTop: 10 },
  link: { ...sf.semibold, fontSize: 14, color: P.spark },
});
