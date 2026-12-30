/** Follow and favourite controls, shared by the cast list and profiles. */
import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";

import type { CharacterId } from "./content";
import { CAST } from "./content";
import { Glyph } from "./glyph";
import { Face, Role } from "./parts";
import { toggleFavorite, toggleFollow, useGossip } from "./store";
import { s, TONE } from "./theme";

export function FollowButtons({
  who,
  grow,
}: {
  who: CharacterId;
  grow?: boolean;
}) {
  const { following, favorites } = useGossip();
  const followed = following.includes(who);
  const starred = favorites.includes(who);
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        flex: grow ? 1 : undefined,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Favorite ${CAST[who].handle}`}
        accessibilityState={{ selected: starred }}
        hitSlop={10}
        onPress={() => toggleFavorite(who)}
      >
        <Glyph
          name="star"
          size={28}
          color={starred ? "#FFD93D" : TONE.quiet}
          fill={starred ? "#FFD93D" : "none"}
        />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() => toggleFollow(who)}
        style={{
          flex: grow ? 1 : undefined,
          minWidth: 104,
          minHeight: 36,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 10,
          borderWidth: 1,
          borderColor: followed ? "#3A3A3C" : TONE.ink,
          backgroundColor: followed ? "transparent" : TONE.ink,
        }}
      >
        <Text style={[s.sortText, { color: followed ? TONE.ink : "#000" }]}>
          {followed ? "Following" : "Follow"}
        </Text>
      </Pressable>
    </View>
  );
}

export function CastRow({ who }: { who: CharacterId }) {
  const router = useRouter();
  return (
    <View style={[s.row, { alignItems: "center", paddingVertical: 10 }]}>
      <Face who={who} size={52} />
      <Pressable
        accessibilityRole="link"
        onPress={() => router.push(`/gossip/character?who=${who}`)}
        style={{ flex: 1 }}
      >
        <Text style={s.handle} numberOfLines={1}>
          {CAST[who].handle}
        </Text>
        <Role who={who} />
      </Pressable>
      <FollowButtons who={who} />
    </View>
  );
}
