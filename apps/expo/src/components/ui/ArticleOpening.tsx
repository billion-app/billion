import type { ImageSource } from "expo-image";
import type { ReactNode } from "react";
import { useContext, useState } from "react";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import Animated, {
  Easing,
  FadeInDown,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
} from "react-native-reanimated";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";

import {
  BillReaderPalette as R,
  BillReaderSpace as S,
  sf,
  BillReaderType as T,
} from "~/styles";
import { ScrollOffset } from "./ReadingScroll";

/** Official titles can run to a paragraph; step them down instead of clipping. */
const LONG_TITLE = 70;
/** How much picture shows between the controls and the words. */
const PICTURE_ROOM = 170;

/** One continuous photo/title opening that fades into the canvas.
 * Content sets its height: long titles and Dynamic Type never get cropped.
 */
export function ArticleOpening({
  title,
  metadata,
  imageSource,
  imageCredit,
  titleTestID = "article-title",
  titleLanguage,
  topSpace = 0,
  art,
}: {
  title: string;
  metadata: ReactNode;
  imageSource?: ImageSource;
  imageCredit?: string;
  titleTestID?: string;
  /** Source text keeps its own language for VoiceOver. */
  titleLanguage?: "en";
  /** Room taken by controls floating over the top of the page. */
  topSpace?: number;
  /** A drawing shown when there is no photograph. */
  art?: ReactNode;
}) {
  const [failedUri, setFailedUri] = useState<string>();
  const { fontScale } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const offset = useContext(ScrollOffset);
  const [pictureHeight, setPictureHeight] = useState(0);
  // Pulling past the top grows the picture to fill the gap.
  const stretch = useAnimatedStyle(() => {
    const pulled = Math.max(-(offset?.value ?? 0), 0);
    if (!pulled || !pictureHeight || reduceMotion) return { transform: [] };
    return {
      transform: [
        { translateY: -pulled / 2 },
        { scale: 1 + pulled / pictureHeight },
      ],
    };
  });
  const photo = !!imageSource?.uri && imageSource.uri !== failedUri;
  return (
    <Animated.View
      entering={FadeInDown.withInitialValues({
        opacity: 0,
        transform: [{ translateY: 10 }],
      })
        .duration(240)
        .easing(Easing.out(Easing.cubic))
        .reduceMotion(ReduceMotion.System)}
      key={fontScale}
      style={[s.opening, photo && s.photoOpening]}
      testID="article-opening"
    >
      {photo ? (
        <>
          <Animated.View
            style={[StyleSheet.absoluteFill, stretch]}
            onLayout={(event) =>
              setPictureHeight(event.nativeEvent.layout.height)
            }
          >
            <Image
              source={imageSource}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              cachePolicy="memory-disk"
              recyclingKey={imageSource.uri}
              onError={() => setFailedUri(imageSource.uri)}
              transition={reduceMotion ? 0 : 180}
              accessible={false}
            />
          </Animated.View>
          <LinearGradient
            colors={[
              "transparent",
              "rgba(0,0,0,0.2)",
              "rgba(0,0,0,0.78)",
              R.canvas,
            ]}
            locations={[0.12, 0.4, 0.7, 1]}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
          <View style={{ height: PICTURE_ROOM + topSpace }} />
          {imageCredit ? <Text style={s.credit}>{imageCredit}</Text> : null}
        </>
      ) : (
        <>
          <View style={{ height: topSpace }} />
          {art ? <View style={s.art}>{art}</View> : null}
        </>
      )}
      <View style={s.identity}>{metadata}</View>
      <Text
        style={[s.title, title.length > LONG_TITLE && s.longTitle]}
        accessibilityRole="header"
        accessibilityLanguage={titleLanguage}
        testID={titleTestID}
      >
        {title}
      </Text>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  opening: { gap: 8, paddingTop: 8, paddingBottom: 12 },
  photoOpening: {
    marginHorizontal: -S.page,
    paddingHorizontal: S.page,
    paddingTop: 0,
  },
  art: { height: 220, borderRadius: 28, overflow: "hidden", marginBottom: 8 },
  longTitle: { fontSize: 26, lineHeight: 31, letterSpacing: -0.6 },
  credit: {
    ...T.label,
    ...sf.semibold,
    fontSize: 12,
    color: R.text,
    alignSelf: "flex-end",
    backgroundColor: "rgba(0,0,0,0.7)",
    borderRadius: 999,
    overflow: "hidden",
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  identity: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 8,
    rowGap: 4,
  },
  title: {
    ...T.display,
    ...sf.heavy,
    fontSize: 34,
    lineHeight: 39,
    letterSpacing: -1,
    color: R.text,
  },
});
