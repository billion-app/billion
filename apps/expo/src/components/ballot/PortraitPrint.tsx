/**
 * A candidate's photograph as a large print: a paper edge, set slightly askew.
 * The one in front gets a gold edge and Apple's seal. Without a photo, or if it
 * cannot load, the print carries their initials.
 */
import type { StyleProp, ViewStyle } from "react-native";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";

import { webUrl } from "~/components/ballot-evidence/model";
import { Icon } from "~/components/ui/Icon";
import { DigestPalette as P, sf } from "~/styles";
import { inkTilt } from "~/utils/ink";
import { candidateInitials } from "./CandidatePortrait";

export function PortraitPrint({
  name,
  photoUrl,
  leading,
  style,
  label,
}: {
  name: string;
  photoUrl?: string;
  leading?: boolean;
  /** Sets the width; the height follows. */
  style?: StyleProp<ViewStyle>;
  /** Spoken for the photo; omit when words beside it name the person. */
  label?: string;
}) {
  const [failed, setFailed] = useState<string>();
  const uri = webUrl(photoUrl);
  const shown = uri && failed !== uri ? uri : undefined;
  return (
    <View style={style}>
      <View
        style={[
          s.paper,
          leading && s.front,
          { transform: [{ rotate: `${inkTilt(name) * 0.6}deg` }] },
        ]}
      >
        <View style={s.picture}>
          {shown ? (
            <Image
              source={{ uri: shown }}
              style={s.photo}
              contentFit="cover"
              // Faces sit high in a portrait, so trim from the bottom.
              contentPosition="top"
              onError={() => setFailed(shown)}
              accessible={!!label}
              accessibilityLabel={label}
            />
          ) : (
            <Text style={s.initials} maxFontSizeMultiplier={1}>
              {candidateInitials(name)}
            </Text>
          )}
        </View>
      </View>
      {leading ? (
        <View style={s.seal} accessible={false}>
          <SymbolView
            name="checkmark.seal.fill"
            size={40}
            type="palette"
            // The tick first, then the seal around it.
            colors={[P.ink, P.spark]}
            resizeMode="scaleAspectFit"
            fallback={<Icon name="check" size={24} color={P.spark} />}
          />
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  paper: {
    aspectRatio: 0.8,
    padding: 4,
    borderRadius: 22,
    backgroundColor: "#E9E0CC",
  },
  front: { backgroundColor: P.spark },
  picture: {
    flex: 1,
    overflow: "hidden",
    borderRadius: 18,
    backgroundColor: "#33291A",
    alignItems: "center",
    justifyContent: "center",
  },
  photo: { width: "100%", height: "100%" },
  initials: { ...sf.heavy, fontSize: 48, color: "#E9E0CC" },
  seal: {
    position: "absolute",
    right: -10,
    top: -12,
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: P.canvas,
    alignItems: "center",
    justifyContent: "center",
  },
});
