/**
 * The debate map: every post at once, as an outline that fits the phone. Yes
 * arguments come first, then No, and each reply sits indented under what it
 * answers. The line into a reply says what it does: solid green backs up, a
 * red sawtooth challenges, grey dashes add a condition or ask for proof. It
 * scrolls one way, down, so nothing hides off the side of the screen.
 */
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import type {
  OutlineRow,
  Relation,
} from "~/components/debate/model/map-layout";
import type { RouterOutputs } from "~/utils/api";
import { Glyph } from "~/components/debate/glyphs";
import { D } from "~/components/debate/kit";
import {
  mapLinks,
  outlineMap,
  zigzag,
} from "~/components/debate/model/map-layout";
import { VERB_PAST, VerbPast } from "~/components/debate/Post";
import {
  Avatar,
  EmptyState,
  ErrorState,
  M,
  Skeleton,
  useAuthorName,
} from "~/components/debate/ui";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { trpc } from "~/utils/api";

type MapPost = RouterOutputs["debate"]["map"][number];

/** The picture on each row. */
const FACE = 28;
/** How far each reply steps in from what it answers. */
const INDENT = 36;
/** Space above and below a row's words. */
const PAD = 12;
/** Where a picture's centre sits, measured from the top of its row. */
const MID = PAD + FACE / 2;
const RAIL = 2;
const GREEN = "#30D158";

const LINE: Record<Relation, { color: string; dash?: string }> = {
  yes: { color: D.yes },
  no: { color: D.no },
  supports: { color: GREEN },
  challenges: { color: D.danger },
  condition: { color: "#8A8A8A", dash: "3 4" },
};

export default function MapRoute() {
  const { debateId } = useLocalSearchParams<{ debateId: string }>();
  const { t } = useAppTranslation();
  const router = useRouter();
  const query = useQuery(trpc.debate.map.queryOptions({ debateId }));
  const posts = query.data ?? [];
  const outline = outlineMap(posts, mapLinks(posts));
  const byId = new Map(posts.map((post) => [post.id, post]));

  const open = (postId: string) => {
    // A reply opens inside its argument's thread.
    let root = byId.get(postId);
    while (root?.parentId) root = byId.get(root.parentId);
    router.back();
    if (root)
      router.push({
        pathname: "/debate/post/[postId]",
        params: { postId: root.id },
      });
  };

  return (
    <View style={styles.sheet}>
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
        posts.length ? (
          <ScrollView contentContainerStyle={styles.content}>
            <Legend />
            {(["yes", "no"] as const).map((answer) =>
              outline[answer].length ? (
                <View key={answer} style={styles.section}>
                  <View style={styles.sectionHead}>
                    <View
                      style={[styles.sideDot, { backgroundColor: D[answer] }]}
                    />
                    <Text
                      style={[styles.sideName, { color: D[answer] }]}
                      accessibilityRole="header"
                      maxFontSizeMultiplier={1.6}
                    >
                      {t(answer === "yes" ? "debate.tab.yes" : "debate.tab.no")}
                    </Text>
                    <Text style={styles.sideCount} maxFontSizeMultiplier={1.6}>
                      {t("debate.posts", { count: outline[answer].length })}
                    </Text>
                  </View>
                  {outline[answer].map((row, index) => {
                    const post = byId.get(row.id);
                    return post ? (
                      <MapRow
                        key={row.id}
                        row={row}
                        post={post}
                        first={index === 0}
                        onPress={() => open(row.id)}
                      />
                    ) : null;
                  })}
                </View>
              ) : null,
            )}
            <Text style={styles.hint}>{t("debate.map.what")}</Text>
          </ScrollView>
        ) : (
          <EmptyState title={t("debate.map.empty")} />
        )
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <View style={{ padding: M }}>
          <Skeleton shape="quote" />
        </View>
      )}
    </View>
  );
}

/** What each kind of line means, read before the map itself. */
function Legend() {
  const { t } = useAppTranslation();
  const items = [
    ["debate.map.backs", "supports"],
    ["debate.map.challenges", "challenges"],
    ["debate.map.asks", "condition"],
  ] as const;
  return (
    <View style={styles.legend}>
      {items.map(([key, relation]) => (
        <View key={key} style={styles.legendItem}>
          <Stub relation={relation} width={22} />
          <Text style={styles.legendText} maxFontSizeMultiplier={1.6}>
            {t(key)}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** The short sideways line into a reply, drawn in its relation's style. */
function Stub({ relation, width }: { relation: Relation; width: number }) {
  const line = LINE[relation];
  const d =
    relation === "challenges"
      ? zigzag({ x: 1, y: 6 }, { x: width - 1, y: 6 }, 4, 2.5)
      : `M1 6 L${width - 1} 6`;
  return (
    <Svg width={width} height={12}>
      <Path
        d={d}
        stroke={line.color}
        strokeWidth={1.8}
        strokeDasharray={line.dash}
        strokeLinejoin="round"
        strokeLinecap="round"
        fill="none"
      />
    </Svg>
  );
}

function MapRow({
  row,
  post,
  first,
  onPress,
}: {
  row: OutlineRow;
  post: MapPost;
  /** The first argument on its side sits right under the side's name. */
  first: boolean;
  onPress: () => void;
}) {
  const { t } = useAppTranslation();
  const authorName = useAuthorName();
  const name = authorName(post.author);
  const indent = (row.depth - 1) * INDENT;
  const parentColumn = row.depth - 2;
  const columnX = (column: number) => column * INDENT + FACE / 2 - RAIL / 2;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { paddingLeft: M + indent },
        row.depth === 1 && !first && styles.argument,
        pressed && styles.pressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={[
        name,
        post.kind === "argument" ? null : t(VERB_PAST[post.kind]),
        post.removed ? t("debate.map.gone") : post.body,
        post.closed ? t("debate.conceded.closed") : null,
      ]
        .filter(Boolean)
        .join(". ")}
      accessibilityHint={t("debate.map.readHint")}
      testID={`debate-map-row-${row.id}`}
    >
      {/* The gutter: lines from each ancestor, drawn behind nothing. */}
      <View style={[styles.gutter, { left: M }]} pointerEvents="none">
        {row.rails
          .slice(0, -1)
          .map((runs, column) =>
            runs ? (
              <View
                key={column}
                style={[
                  styles.rail,
                  { left: columnX(column), top: 0, bottom: 0 },
                ]}
              />
            ) : null,
          )}
        {parentColumn >= 0 ? (
          <>
            <View
              style={[
                styles.rail,
                row.rails[parentColumn]
                  ? { left: columnX(parentColumn), top: 0, bottom: 0 }
                  : { left: columnX(parentColumn), top: 0, height: MID },
              ]}
            />
            <View
              style={{
                position: "absolute",
                left: columnX(parentColumn) + RAIL / 2,
                top: MID - 6,
              }}
            >
              <Stub
                relation={row.relation}
                width={INDENT - FACE / 2 - RAIL / 2 - 3}
              />
            </View>
          </>
        ) : null}
        {row.hasReplies ? (
          <View
            style={[
              styles.rail,
              {
                left: columnX(row.depth - 1),
                top: MID + FACE / 2 + 4,
                bottom: 0,
              },
            ]}
          />
        ) : null}
      </View>
      <View style={[styles.face, post.closed && styles.closed]}>
        <Avatar author={post.author} size={FACE} />
      </View>
      <View style={[styles.words, post.closed && styles.closed]}>
        <Text style={styles.name} numberOfLines={1} maxFontSizeMultiplier={1.6}>
          {name}
          {post.kind !== "argument" ? (
            <>
              {"  "}
              <VerbPast kind={post.kind} />
            </>
          ) : null}
        </Text>
        <Text
          style={[styles.body, post.removed && styles.removed]}
          numberOfLines={2}
        >
          {post.removed ? t("debate.map.gone") : post.body}
        </Text>
        {post.closed ? (
          <Text style={styles.closedNote} maxFontSizeMultiplier={1.6}>
            {t("debate.conceded.closed")}
          </Text>
        ) : null}
      </View>
    </Pressable>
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
  content: { paddingBottom: 40 },
  legend: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 16,
    rowGap: 8,
    paddingHorizontal: M,
    paddingTop: 16,
    paddingBottom: 4,
  },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendText: { fontSize: 13, color: D.soft, fontWeight: "500" },
  section: { marginTop: 20 },
  sectionHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: M,
    paddingBottom: 4,
  },
  sideDot: { width: 8, height: 8, borderRadius: 4 },
  sideName: { fontSize: 15, fontWeight: "700" },
  sideCount: { fontSize: 13, color: D.soft, fontWeight: "500" },
  row: {
    flexDirection: "row",
    gap: 10,
    paddingRight: M,
    paddingVertical: PAD,
  },
  /** Room between one argument's family and the next. */
  argument: { marginTop: 12 },
  pressed: { backgroundColor: "rgba(255,255,255,0.05)" },
  gutter: { position: "absolute", top: 0, bottom: 0, right: 0 },
  rail: { position: "absolute", width: RAIL, backgroundColor: D.thread },
  face: { width: FACE, height: FACE },
  words: { flex: 1, minWidth: 0, gap: 2 },
  closed: { opacity: 0.45 },
  name: { color: D.name, fontSize: 14, lineHeight: 18, fontWeight: "600" },
  body: { color: D.text, fontSize: 15, lineHeight: 20, fontWeight: "500" },
  removed: { color: D.muted, fontStyle: "italic" },
  closedNote: { color: D.soft, fontSize: 12, lineHeight: 16, marginTop: 2 },
  hint: {
    fontSize: 13,
    color: D.soft,
    paddingHorizontal: M,
    paddingTop: 24,
    lineHeight: 18,
  },
});
