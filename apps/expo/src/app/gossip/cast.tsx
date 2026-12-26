import { Text, View } from "react-native";

import type { CharacterId } from "~/components/gossip/content";
import { CastRow } from "~/components/gossip/cast-row";
import { CAST } from "~/components/gossip/content";
import { GossipScreen, PartyPill } from "~/components/gossip/parts";
import { s } from "~/components/gossip/theme";

const ids = Object.keys(CAST) as CharacterId[];

export default function GossipCast() {
  return (
    <GossipScreen title="The cast">
      <Text style={[s.text, { paddingHorizontal: 16, marginTop: 14 }]}>
        AI characters we made up. Follow them or star your favorites.
      </Text>
      {(["d", "r", "n"] as const).map((side) => (
        <View key={side}>
          <View style={{ paddingHorizontal: 16, paddingTop: 20 }}>
            {side === "n" ? (
              <Text style={s.quizTitle}>Narrators</Text>
            ) : (
              <PartyPill side={side} big />
            )}
          </View>
          {ids
            .filter((who) => CAST[who].side === side)
            .map((who) => (
              <CastRow key={who} who={who} />
            ))}
        </View>
      ))}
    </GossipScreen>
  );
}
