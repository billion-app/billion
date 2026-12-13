/**
 * Debates on the home page, set into the feed as a sideways row of posts: one
 * recent reason per bill, over the bill's picture. A card opens that reason and
 * everything said about it.
 */
import type { Href } from "expo-router";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import type { RouterOutputs } from "~/utils/api";
import { SubjectArt } from "~/components/viz/SubjectArt";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { useDebateOpen } from "~/hooks/useDebate";
import { sf } from "~/styles";
import { trpc } from "~/utils/api";
import { ageOf } from "~/utils/debate-map";
import { contentImageSource } from "~/utils/editorial-visuals";
import { subjectFor } from "~/utils/subject-art";
import { D, Face, Glyph } from "./parts";
import { YourTurn } from "./YourTurn";

type Highlight = RouterOutputs["debate"]["highlights"][number];

const GAP = 10;
const EDGE = 20;

function Card({ item, width }: { item: Highlight; width: number }) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const name = item.byBillion
    ? t("debate.billion")
    : item.officialSource
      ? t(`debate.official.${item.side}`)
      : (item.author ?? "");
  const age = ageOf(item.createdAt);
  const side = t(item.side === "no" ? "debate.arguesNo" : "debate.arguesYes");
  const picture = contentImageSource(item.thumbnailUrl ?? undefined);
  // A bill nothing matches still gets a drawing, never an empty strip.
  const subject =
    subjectFor({
      visual: item.visual,
      title: item.title,
      description: item.description,
      type: "bill",
    }) ?? "town";

  return (
    <Pressable
      style={({ pressed }) => [s.card, { width }, pressed && { opacity: 0.8 }]}
      onPress={() =>
        router.push({
          pathname: "/debate",
          params: { billId: item.billId, claim: item.claimId },
        } as unknown as Href)
      }
      accessibilityRole="button"
      accessibilityLabel={[name, side, item.body, item.title].join(". ")}
      testID={`home-debate-${item.billId}`}
    >
      <View style={s.head}>
        <Face
          name={item.author}
          mascot={item.mascot}
          billion={item.byBillion}
          official={!!item.officialSource}
          size={28}
        />
        <Text style={s.name} numberOfLines={1}>
          {name}
        </Text>
        <Text style={s.age}>
          {age.unit === "now"
            ? t("debate.now")
            : t(`debate.${age.unit}`, { count: age.count })}
        </Text>
      </View>
      {/* Only the first line: the argument is finished inside the debate. */}
      <Text style={s.words} numberOfLines={1}>
        {item.body}
      </Text>
      <View style={s.picture}>
        {picture ? (
          <Image
            source={picture}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            accessibilityLabel=""
          />
        ) : (
          <SubjectArt
            subject={subject}
            seed={item.billId}
            style={StyleSheet.absoluteFill}
          />
        )}
      </View>
      <View style={s.foot}>
        <View style={{ flex: 1 }}>
          <Text style={s.bill} numberOfLines={1}>
            {item.title}
          </Text>
          <Text
            style={[s.side, { color: item.side === "no" ? D.no : D.yes }]}
            numberOfLines={1}
          >
            {side}
          </Text>
        </View>
        <View style={s.replies}>
          <Glyph name="reply" size={18} color={D.icon} />
          {item.replies ? <Text style={s.age}>{item.replies}</Text> : null}
        </View>
      </View>
    </Pressable>
  );
}

export function HomeDebates() {
  const { t } = useAppTranslation();
  const { width } = useWindowDimensions();
  const open = useDebateOpen();
  const query = useQuery({
    ...trpc.debate.highlights.queryOptions(),
    enabled: open,
  });
  const items = query.data ?? [];
  if (!open || !items.length) return null;

  // Each writer once, with the picture they chose.
  const faces = new Map(
    items.flatMap((item) =>
      item.author ? [[item.author, item.mascot] as const] : [],
    ),
  );
  const writers = [...faces.keys()];
  // A good part of the next card shows, to say the row moves.
  const cardWidth = items.length > 1 ? width * 0.7 : width - EDGE * 2;

  return (
    <View style={s.section}>
      {/* One, the oldest: Home points the way and Your thinking lists all. */}
      <YourTurn limit={1} inset={EDGE} />
      <View style={s.title}>
        <Text style={s.heading} accessibilityRole="header">
          {t("debate.homeTitle")}
        </Text>
        {writers[0] ? (
          <View style={s.who}>
            <View style={s.faces}>
              {writers.slice(0, 3).map((writer, index) => (
                <View
                  key={writer}
                  style={[s.face, index > 0 && { marginLeft: -7 }]}
                >
                  <Face name={writer} mascot={faces.get(writer)} size={20} />
                </View>
              ))}
            </View>
            <Text style={s.whoText} numberOfLines={1}>
              {t(writers.length > 1 ? "debate.homeMany" : "debate.homeOne", {
                name: writers[0],
              })}
            </Text>
          </View>
        ) : null}
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={cardWidth + GAP}
        contentContainerStyle={s.row}
      >
        {items.map((item) => (
          <Card key={item.billId} item={item} width={cardWidth} />
        ))}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  section: { marginTop: 26, gap: 12 },
  title: { paddingHorizontal: EDGE, gap: 6 },
  heading: { ...sf.bold, fontSize: 26, letterSpacing: -0.6, color: D.text },
  who: { flexDirection: "row", alignItems: "center", gap: 8 },
  faces: { flexDirection: "row" },
  face: { borderRadius: 12, borderWidth: 1.5, borderColor: D.ground },
  whoText: { ...sf.medium, flexShrink: 1, fontSize: 15, color: D.soft },
  row: { paddingHorizontal: EDGE, gap: GAP },
  card: {
    backgroundColor: "#17181B",
    borderRadius: 20,
    overflow: "hidden",
    paddingTop: 12,
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
  },
  name: { ...sf.semibold, flexShrink: 1, fontSize: 15, color: D.name },
  age: { ...sf.medium, fontSize: 15, color: D.soft },
  words: {
    ...sf.medium,
    fontSize: 15,
    lineHeight: 21,
    color: D.text,
    marginTop: 8,
    marginBottom: 10,
    paddingHorizontal: 12,
  },
  picture: { height: 84, backgroundColor: "#1F2024" },
  bill: { ...sf.medium, fontSize: 13, color: D.soft },
  foot: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  side: { ...sf.semibold, fontSize: 13 },
  replies: { flexDirection: "row", alignItems: "center", gap: 6 },
});
