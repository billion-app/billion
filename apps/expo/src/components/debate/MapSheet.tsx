/**
 * The whole debate drawn at once: the question at the top, reasons for yes
 * hanging to the left and for no to the right. A solid line backs, a sawtooth
 * challenges, and a claim used twice has a second, dashed line. The list pages
 * are the readable equivalent; this shows the shape.
 */
import { useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Svg, { Circle, G, Path, Rect, Text as SvgText } from "react-native-svg";

import type { DebateMap } from "~/hooks/useDebate";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestPalette as P, sf } from "~/styles";
import { layoutMap, zigzag } from "~/utils/debate-map";
import { claimName, StatusMark } from "./ClaimPost";
import { MascotAt, mascotColor } from "./Mascot";
import { D, Sheet, SolidButton } from "./parts";

export function MapSheet({
  map,
  focus,
  onOpen,
  onClose,
}: {
  map: DebateMap;
  /** The claim the reader came from, ringed in the theme colour. */
  focus?: string;
  onOpen: (claimId: string) => void;
  onClose: () => void;
}) {
  const { t } = useAppTranslation();
  const { width } = useWindowDimensions();
  const [picked, setPicked] = useState(focus ?? null);
  const drawing = layoutMap(map.claims, map.links, width);
  const claims = new Map(map.claims.map((claim) => [claim.id, claim]));
  const centre = drawing.root;
  const at = new Map(drawing.nodes.map((node) => [node.id, node]));
  const chosen = picked ? claims.get(picked) : undefined;
  // A map a little wider than the phone is shrunk to fit; a much wider one
  // stops shrinking while circles can still be tapped, and scrolls sideways.
  const scale = Math.max(0.72, Math.min(1, width / drawing.width));

  return (
    <Sheet
      title={t("debate.mapTitle")}
      onClose={onClose}
      closeLabel={t("debate.close")}
    >
      <View style={s.sides}>
        <Text style={[s.side, { color: D.yes }]}>{t("debate.tabYes")}</Text>
        <Text style={[s.side, { color: D.no }]}>{t("debate.tabNo")}</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <Svg
          width={drawing.width * scale}
          height={drawing.height * scale}
          viewBox={`0 0 ${drawing.width} ${drawing.height}`}
        >
          {drawing.edges.map((edge) => {
            const from = at.get(edge.fromId);
            const to = edge.toId ? at.get(edge.toId) : centre;
            if (!from || !to) return null;
            const color =
              edge.relation === "yes"
                ? D.yes
                : edge.relation === "no"
                  ? D.no
                  : edge.relation === "challenges"
                    ? D.challenge
                    : "#8A8A8A";
            // A second use bows out to one side, clear of the tree.
            const bend = `M${from.x} ${from.y} Q${(from.x + to.x) / 2 + (from.y - to.y) * 0.35} ${(from.y + to.y) / 2 - (from.x - to.x) * 0.35} ${to.x} ${to.y}`;
            return (
              <Path
                key={edge.id}
                d={
                  edge.cross
                    ? bend
                    : edge.relation === "challenges"
                      ? zigzag(from, to)
                      : `M${from.x} ${from.y} L${to.x} ${to.y}`
                }
                stroke={color}
                strokeWidth={1.8}
                strokeOpacity={edge.cross ? 0.55 : 0.85}
                strokeDasharray={edge.cross ? "3 5" : undefined}
                strokeLinejoin="round"
                strokeLinecap="round"
                fill="none"
              />
            );
          })}
          <Circle cx={centre.x} cy={centre.y} r={26} fill={D.text} />
          <SvgText
            x={centre.x}
            y={centre.y + 10}
            fontSize={28}
            fontWeight="800"
            textAnchor="middle"
            fill="#000000"
          >
            ?
          </SvgText>
          {drawing.nodes.map((node) => {
            const claim = claims.get(node.id);
            if (!claim) return null;
            const gone =
              claim.status === "given_up" || claim.status === "removed";
            const color = gone
              ? "#444444"
              : claim.byBillion
                ? P.spark
                : claim.author
                  ? mascotColor(claim.author.name, claim.author.mascot)
                  : claim.official
                    ? // An official argument wears its side's colour.
                      claim.official.side === "no"
                      ? D.no
                      : D.yes
                    : "#444444";
            const selected = picked === node.id;
            const r = node.depth === 1 ? 18 : 14;
            const ring = selected
              ? P.spark
              : claim.status === "unanswered"
                ? D.challenge
                : claim.status === "holding"
                  ? D.text
                  : "transparent";
            return (
              <G
                key={node.id}
                onPress={() => setPicked(node.id)}
                accessibilityLabel={claim.body}
              >
                <Circle cx={node.x} cy={node.y} r={r + 12} fill="transparent" />
                <Circle
                  cx={node.x}
                  cy={node.y}
                  r={r + 4.5}
                  fill={D.ground}
                  stroke={ring}
                  strokeWidth={selected ? 3 : 1.8}
                  strokeDasharray={
                    claim.status === "unanswered" && !selected
                      ? "3 4"
                      : undefined
                  }
                />
                {claim.kind === "belief" ? (
                  <Rect
                    x={node.x - r * 0.72}
                    y={node.y - r * 0.72}
                    width={r * 1.44}
                    height={r * 1.44}
                    rx={3}
                    fill={color}
                    rotation={45}
                    origin={`${node.x}, ${node.y}`}
                  />
                ) : (
                  <Circle cx={node.x} cy={node.y} r={r} fill={color} />
                )}
                {gone ? (
                  <Path
                    d={`M${node.x - 6} ${node.y - 6} l12 12 M${node.x + 6} ${node.y - 6} l-12 12`}
                    stroke="#BBBBBB"
                    strokeWidth={2}
                    strokeLinecap="round"
                  />
                ) : claim.kind === "point" && claim.author ? (
                  <MascotAt
                    name={claim.author.name}
                    mascot={claim.author.mascot}
                    x={node.x}
                    y={node.y}
                    r={r}
                  />
                ) : claim.byBillion ? (
                  <SvgText
                    x={node.x}
                    y={node.y + r * 0.36}
                    fontSize={r}
                    fontWeight="700"
                    textAnchor="middle"
                    fill="#000000"
                  >
                    B
                  </SvgText>
                ) : null}
              </G>
            );
          })}
        </Svg>
      </ScrollView>

      <View style={s.legend}>
        {(
          [
            ["debate.mapBacks", "M2 6 L26 6", "#8A8A8A", undefined],
            [
              "debate.mapChallenge",
              zigzag({ x: 2, y: 6 }, { x: 26, y: 6 }, 6),
              D.challenge,
              undefined,
            ],
            ["debate.mapOpen", "M2 6 L26 6", D.challenge, "3 4"],
          ] as const
        ).map(([key, path, color, dash]) => (
          <View key={key} style={s.legendItem}>
            <Svg width={28} height={12}>
              <Path
                d={path}
                stroke={color}
                strokeWidth={1.8}
                strokeDasharray={dash}
                fill="none"
              />
            </Svg>
            <Text style={s.legendText}>{t(key)}</Text>
          </View>
        ))}
      </View>

      {chosen ? (
        <View style={s.peek}>
          <Text style={s.peekName}>{claimName(chosen, t)}</Text>
          <Text style={s.peekBody}>
            {chosen.body ||
              t(chosen.hidden ? "debate.hiddenByYou" : "debate.status.removed")}
          </Text>
          <StatusMark claim={chosen} links={map.links} />
          <SolidButton
            label={t("debate.open")}
            onPress={() => onOpen(chosen.id)}
            style={{ marginTop: 6 }}
            testID="debate-map-open"
          />
        </View>
      ) : (
        <Text style={s.hint}>{t("debate.mapHint")}</Text>
      )}
      <Text style={s.hint}>{t("debate.whatItShows")}</Text>
    </Sheet>
  );
}

const s = StyleSheet.create({
  sides: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: D.page,
    paddingTop: 16,
  },
  side: { ...sf.semibold, fontSize: 15 },
  legend: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 18,
    paddingVertical: 12,
    paddingHorizontal: D.page,
  },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 7 },
  legendText: { ...sf.medium, fontSize: 13, color: D.soft },
  peek: {
    marginHorizontal: D.page,
    paddingTop: 14,
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: D.line,
  },
  peekName: { ...sf.semibold, fontSize: 15, color: D.text },
  peekBody: { ...sf.medium, fontSize: 17, lineHeight: 23, color: D.text },
  hint: {
    ...sf.medium,
    fontSize: 13,
    color: D.soft,
    textAlign: "center",
    paddingHorizontal: D.page,
    paddingTop: 14,
  },
});
