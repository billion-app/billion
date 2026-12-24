/**
 * Nacho's debate map (#640): the whole debate drawn at once, the question at
 * the top, Yes arguments hanging left and No right. A solid line backs up, a
 * sawtooth challenges, a dotted line adds a condition or asks for proof. The
 * list is the readable equivalent; this shows the shape.
 */
import { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Svg, { Circle, G, Path, Text as SvgText } from "react-native-svg";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import { useShownBody } from "~/components/debate/BillionPost";
import { Glyph } from "~/components/debate/glyphs";
import { D } from "~/components/debate/kit";
import { MascotAt, mascotColor } from "~/components/debate/Mascot";
import {
  layoutMap,
  mapLinks,
  zigzag,
} from "~/components/debate/model/map-layout";
import { VerbPast } from "~/components/debate/Post";
import { ErrorState, Skeleton, useAuthorName } from "~/components/debate/ui";
import { useSheetTop } from "~/components/debate/useSheetTop";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { trpc } from "~/utils/api";

const LINE: Record<string, string> = {
  yes: D.yes,
  no: D.no,
  supports: "#30D158",
  challenges: D.danger,
  condition: "#8A8A8A",
};

export default function MapRoute() {
  const { debateId } = useLocalSearchParams<{ debateId: string }>();
  const { t } = useAppTranslation();
  const router = useRouter();
  const sheetTop = useSheetTop();
  const authorName = useAuthorName();
  const { width } = useWindowDimensions();
  const query = useQuery(trpc.debate.map.queryOptions({ debateId }));
  const [picked, setPicked] = useState<string | null>(null);
  const posts = query.data ?? [];
  const drawing = layoutMap(posts, mapLinks(posts), width);
  const at = new Map(drawing.nodes.map((node) => [node.id, node]));
  const byId = new Map(posts.map((post) => [post.id, post]));
  const chosen = picked ? byId.get(picked) : undefined;
  // Billion's words are read in the reader's language from its bill.
  const about = useQuery({
    ...trpc.debate.get.queryOptions({ id: debateId }),
    enabled: chosen?.author.kind === "billion",
  });
  const chosenBody = useShownBody(chosen, about.data?.bill?.id);
  const scale = Math.max(0.72, Math.min(1, width / drawing.width));

  const open = (postId: string) => {
    const post = byId.get(postId);
    // A reply opens inside its argument's thread.
    let root = post;
    while (root?.parentId) root = byId.get(root.parentId);
    router.back();
    if (root)
      router.push({
        pathname: "/debate/post/[postId]",
        params: { postId: root.id },
      });
  };

  return (
    <View style={[styles.sheet, { paddingTop: sheetTop }]}>
      <View style={styles.top}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={t("debate.cancel")}
          style={styles.close}
        >
          <Glyph name="close" size={18} color={D.text} />
        </Pressable>
        <Text style={styles.title} accessibilityRole="header">
          {t("debate.map.title")}
        </Text>
        <View style={styles.close} />
      </View>
      {query.data ? (
        <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
          <View style={styles.sides}>
            <Text style={[styles.side, { color: D.yes }]}>
              {t("debate.tab.yes")}
            </Text>
            <Text style={[styles.side, { color: D.no }]}>
              {t("debate.tab.no")}
            </Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            // Opens on the question, with both sides reaching out of view.
            contentOffset={{
              x: Math.max(0, drawing.root.x * scale - width / 2),
              y: 0,
            }}
          >
            <Svg
              width={drawing.width * scale}
              height={drawing.height * scale}
              viewBox={`0 0 ${drawing.width} ${drawing.height}`}
            >
              {drawing.edges.map((edge) => {
                const from = at.get(edge.fromId);
                const to = edge.toId ? at.get(edge.toId) : drawing.root;
                if (!from || !to) return null;
                return (
                  <Path
                    key={edge.id}
                    d={
                      edge.relation === "challenges"
                        ? zigzag(from, to)
                        : `M${from.x} ${from.y} L${to.x} ${to.y}`
                    }
                    stroke={LINE[edge.relation]}
                    strokeWidth={1.8}
                    strokeOpacity={0.85}
                    strokeDasharray={
                      edge.relation === "condition" ? "3 4" : undefined
                    }
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    fill="none"
                  />
                );
              })}
              <Circle
                cx={drawing.root.x}
                cy={drawing.root.y}
                r={26}
                fill={D.text}
              />
              <SvgText
                x={drawing.root.x}
                y={drawing.root.y + 10}
                fontSize={28}
                fontWeight="800"
                textAnchor="middle"
                fill="#000000"
              >
                ?
              </SvgText>
              {drawing.nodes.map((node) => {
                const post = byId.get(node.id);
                if (!post) return null;
                const gone = post.removed;
                const person =
                  post.author.kind === "person" ? post.author : null;
                const color = gone
                  ? "#444444"
                  : person
                    ? mascotColor(person.name, person.mascot)
                    : "#3A3A3C";
                const selected = picked === node.id;
                const r = node.depth === 1 ? 18 : 14;
                return (
                  <G
                    key={node.id}
                    onPress={() => setPicked(node.id)}
                    accessibilityLabel={post.body}
                    // A conceded post stays in place, receded like its thread.
                    opacity={post.closed ? 0.4 : 1}
                  >
                    <Circle
                      cx={node.x}
                      cy={node.y}
                      r={r + 12}
                      fill="transparent"
                    />
                    <Circle
                      cx={node.x}
                      cy={node.y}
                      r={r + 4.5}
                      fill={D.bg}
                      stroke={selected ? D.accent : "transparent"}
                      strokeWidth={3}
                    />
                    <Circle cx={node.x} cy={node.y} r={r} fill={color} />
                    {gone ? (
                      <Path
                        d={`M${node.x - 6} ${node.y - 6} l12 12 M${node.x + 6} ${node.y - 6} l-12 12`}
                        stroke="#BBBBBB"
                        strokeWidth={2}
                        strokeLinecap="round"
                      />
                    ) : person ? (
                      <MascotAt
                        name={person.name}
                        mascot={person.mascot}
                        x={node.x}
                        y={node.y}
                        r={r}
                      />
                    ) : (
                      <Path
                        d={`M${node.x - 5} ${node.y - 7}h7l4 4v10h-11z`}
                        stroke={D.text}
                        strokeWidth={1.5}
                        strokeLinejoin="round"
                        fill="none"
                      />
                    )}
                  </G>
                );
              })}
            </Svg>
          </ScrollView>
          <View style={styles.legend}>
            {(
              [
                ["debate.map.backs", "M2 6 L26 6", "#30D158", undefined],
                [
                  "debate.map.challenges",
                  zigzag({ x: 2, y: 6 }, { x: 26, y: 6 }, 6),
                  D.danger,
                  undefined,
                ],
                ["debate.map.asks", "M2 6 L26 6", "#8A8A8A", "3 4"],
              ] as const
            ).map(([key, path, color, dash]) => (
              <View key={key} style={styles.legendItem}>
                <Svg width={28} height={12}>
                  <Path
                    d={path}
                    stroke={color}
                    strokeWidth={1.8}
                    strokeDasharray={dash}
                    fill="none"
                  />
                </Svg>
                <Text style={styles.legendText}>{t(key)}</Text>
              </View>
            ))}
          </View>
          {chosen ? (
            <View style={styles.peek}>
              <Text style={styles.peekName}>
                {authorName(chosen.author)}
                {chosen.kind !== "argument" ? (
                  <>
                    {" "}
                    <VerbPast kind={chosen.kind} />
                  </>
                ) : null}
              </Text>
              <Text style={styles.peekBody} numberOfLines={4}>
                {chosen.author.kind === "blocked"
                  ? t("debate.hiddenBlocked")
                  : chosen.removed
                    ? t("debate.map.gone")
                    : chosenBody}
              </Text>
              {chosen.author.kind === "blocked" ? null : (
                <Pressable
                  onPress={() => open(chosen.id)}
                  style={({ pressed }) => [
                    styles.read,
                    pressed && { opacity: 0.7 },
                  ]}
                  accessibilityRole="button"
                  testID="debate-map-read"
                >
                  <Text style={styles.readText}>{t("debate.map.read")}</Text>
                </Pressable>
              )}
            </View>
          ) : (
            <Text style={styles.hint}>{t("debate.map.hint")}</Text>
          )}
          <Text style={styles.hint}>{t("debate.map.what")}</Text>
        </ScrollView>
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <View style={{ padding: 16 }}>
          <Skeleton shape="quote" />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: D.sheet },
  top: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingTop: 14,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.line,
  },
  close: {
    width: 44,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    flex: 1,
    textAlign: "center",
    color: D.text,
    fontSize: 16,
    fontWeight: "700",
  },
  sides: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  side: { fontSize: 15, fontWeight: "600" },
  legend: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 18,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 7 },
  legendText: { fontSize: 13, color: D.soft, fontWeight: "500" },
  peek: {
    marginHorizontal: 16,
    paddingTop: 14,
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: D.line,
  },
  peekName: { fontSize: 15, fontWeight: "600", color: D.name },
  peekBody: { fontSize: 17, lineHeight: 23, color: D.text, fontWeight: "500" },
  read: {
    marginTop: 6,
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: D.text,
    alignItems: "center",
    justifyContent: "center",
  },
  readText: { color: "#000000", fontSize: 16, fontWeight: "700" },
  hint: {
    fontSize: 13,
    color: D.soft,
    textAlign: "center",
    paddingHorizontal: 16,
    paddingTop: 14,
    lineHeight: 18,
  },
});
