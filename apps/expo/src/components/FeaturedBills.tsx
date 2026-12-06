import type { SharedValue } from "react-native-reanimated";
import { useState } from "react";
import {
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";

import type { FeaturedBillItem } from "~/utils/featured-bills";
import { Text } from "~/components/Themed";
import { InkMarks } from "~/components/viz/InkMarks";
import { SubjectArt } from "~/components/viz/SubjectArt";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestPalette, DigestRadii, DigestSpace, sf } from "~/styles";
import { cardWords } from "~/utils/card-words";
import { toCardItem } from "~/utils/content";
import { contentImageSource } from "~/utils/editorial-visuals";
import { featuredBillAccessibilityLabel } from "~/utils/featured-bills";
import { JURISDICTIONS, jurisdictionText } from "~/utils/jurisdiction";
import { lawJourney } from "~/utils/law-journey";
import { subjectFor } from "~/utils/subject-art";

const CARD_GAP = DigestSpace.railGap;
/**
 * How much of the next card shows. A card cut off at the edge says "swipe" more
 * clearly than dots do; its words stay hidden until it arrives.
 */
const PEEK = 26;

function FeaturedBillCard({
  item,
  index,
  total,
  width,
  offset,
  here,
  onPress,
}: {
  item: FeaturedBillItem;
  index: number;
  total: number;
  width: number;
  /** How far the row has been swiped. */
  offset: SharedValue<number>;
  /** The place the screen already names. */
  here: string;
  onPress: () => void;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const { language } = useAppTranslation();
  const card = toCardItem(item, { showJurisdiction: true, language });
  const imageSource = contentImageSource(item.imageUri ?? item.thumbnailUrl);
  const words = cardWords({
    title: item.title,
    // An editor's takeaway outranks the generated headline.
    headline: item.featureTakeaway ?? item.headline,
    description: item.description,
    enacted:
      !!card.progress &&
      lawJourney(card.progress.status, card.progress.jurisdiction).outcome ===
        "enacted",
  });
  const subject = subjectFor({
    visual: card.visual,
    title: item.title,
    description: item.description,
    type: item.type,
  });
  const place = item.jurisdiction ?? "federal";
  const elsewhere =
    place !== here && place in JURISDICTIONS
      ? jurisdictionText(place, language).name
      : undefined;
  const step = width + CARD_GAP;
  const inView = useAnimatedStyle(() => ({
    opacity: interpolate(
      Math.abs(offset.value / step - index),
      [0.1, 0.6],
      [1, 0],
      Extrapolation.CLAMP,
    ),
  }));

  return (
    <TouchableOpacity
      style={[s.card, { width }]}
      activeOpacity={0.86}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={featuredBillAccessibilityLabel(
        item,
        index,
        total,
        language,
      )}
      testID="featured-bill-card"
    >
      <View style={s.artwork}>
        {imageSource && !imageFailed ? (
          <Image
            source={imageSource}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={180}
            onError={() => setImageFailed(true)}
            accessible={false}
          />
        ) : subject ? (
          <SubjectArt subject={subject} seed={item.id} style={s.drawing} />
        ) : (
          <View style={s.artworkFallback}>
            <Text style={s.fallbackCode}>{item.jurisdictionCode ?? "US"}</Text>
          </View>
        )}
        <LinearGradient
          colors={[
            "transparent",
            "rgba(0,0,0,0.2)",
            "rgba(0,0,0,0.78)",
            DigestPalette.canvas,
          ]}
          locations={[0.12, 0.4, 0.7, 1]}
          style={StyleSheet.absoluteFill}
        />
        <Animated.View style={[s.overlay, inView]}>
          {elsewhere ? <Text style={s.place}>{elsewhere}</Text> : null}
          <Text style={s.title} numberOfLines={4} maxFontSizeMultiplier={1.4}>
            {words.headline}
          </Text>
        </Animated.View>
      </View>
    </TouchableOpacity>
  );
}

function FeaturedBillsSkeleton({ width }: { width: number }) {
  const { t } = useAppTranslation();
  return (
    <View
      style={s.skeletonRow}
      accessibilityLabel={t("browse.loadingFeatured")}
      accessibilityRole="progressbar"
    >
      {[0, 1].map((index) => (
        <View key={index} style={[s.card, s.skeletonCard, { width }]}>
          <View style={[s.artwork, s.skeletonPlane]} />
        </View>
      ))}
    </View>
  );
}

export function FeaturedBills({
  items,
  loading,
  here,
  onOpen,
}: {
  items: readonly FeaturedBillItem[];
  loading: boolean;
  /** The place the screen already names. */
  here: string;
  onOpen: (item: FeaturedBillItem, index: number) => void;
}) {
  const { width: screenWidth } = useWindowDimensions();
  const cardWidth = screenWidth - DigestSpace.screenPadX - CARD_GAP - PEEK;
  const offset = useSharedValue(0);

  if (!loading && items.length === 0) return null;

  return (
    <View style={s.section} testID="featured-bills">
      {loading ? (
        <FeaturedBillsSkeleton width={cardWidth} />
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[s.row, { paddingRight: CARD_GAP + PEEK }]}
          onScroll={(event) => offset.set(event.nativeEvent.contentOffset.x)}
          scrollEventThrottle={16}
          snapToInterval={cardWidth + CARD_GAP}
          snapToAlignment="start"
          decelerationRate="fast"
          disableIntervalMomentum
          directionalLockEnabled
          nestedScrollEnabled
          alwaysBounceVertical={false}
          alwaysBounceHorizontal
          overScrollMode="never"
        >
          {items.map((item, index) => (
            <FeaturedBillCard
              key={item.id}
              item={item}
              index={index}
              total={items.length}
              width={cardWidth}
              offset={offset}
              here={here}
              onPress={() => onOpen(item, index)}
            />
          ))}
        </ScrollView>
      )}
      {loading ? null : (
        <InkMarks
          count={items.length}
          offset={offset}
          step={cardWidth + CARD_GAP}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  section: { marginTop: 4, gap: 6 },
  row: {
    paddingHorizontal: DigestSpace.screenPadX,
    gap: CARD_GAP,
    alignItems: "flex-start",
  },
  skeletonRow: {
    flexDirection: "row",
    paddingHorizontal: DigestSpace.screenPadX,
    gap: CARD_GAP,
  },
  card: {
    overflow: "hidden",
    borderRadius: DigestRadii.card,
  },
  skeletonCard: { opacity: 0.72 },
  artwork: {
    height: 292,
    overflow: "hidden",
    backgroundColor: DigestPalette.stone,
  },
  artworkFallback: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: DigestPalette.night,
  },
  fallbackCode: {
    ...sf.heavy,
    fontSize: 56,
    lineHeight: 60,
    color: "rgba(255,255,255,0.22)",
  },
  overlay: {
    position: "absolute",
    left: 18,
    right: 18,
    bottom: 18,
  },
  // The drawing keeps clear of the words laid over its lower part.
  drawing: { flex: 1, paddingTop: 8, paddingBottom: 92 },
  place: {
    ...sf.bold,
    fontSize: 14,
    color: DigestPalette.spark,
    marginBottom: 4,
  },
  title: {
    ...sf.heavy,
    fontSize: 24,
    lineHeight: 29,
    letterSpacing: -0.5,
    color: DigestPalette.inkOnNight,
    textShadowColor: "rgba(0,0,0,0.85)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 10,
  },
  skeletonPlane: { backgroundColor: "rgba(255,255,255,0.08)" },
});
