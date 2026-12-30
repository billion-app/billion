import { Text, View } from "react-native";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import { FollowButtons } from "~/components/gossip/cast-row";
import { CAST, POSTS } from "~/components/gossip/content";
import { isCharacter } from "~/components/gossip/model";
import {
  Face,
  GossipScreen,
  PartyPill,
  Picture,
  Row,
} from "~/components/gossip/parts";
import { s } from "~/components/gossip/theme";

export default function GossipCharacter() {
  const router = useRouter();
  const { who } = useLocalSearchParams<{ who?: string }>();
  if (!isCharacter(who)) return <Redirect href="/gossip" />;
  const { name, handle, bio, side } = CAST[who];

  return (
    <GossipScreen title={handle} subtitle="Every account is AI">
      <View style={[s.lead, { paddingBottom: 14, gap: 10 }]}>
        <View style={s.leadWho}>
          <View style={{ flex: 1 }}>
            <Text style={[s.title, { fontSize: 28 }]}>{name}</Text>
            <Text style={s.role}>{handle}</Text>
          </View>
          <Face who={who} size={84} />
        </View>
        <Text style={s.text}>{bio}</Text>
        <View style={s.roleRow}>
          <Text style={s.role}>AI character</Text>
          {side === "n" ? null : <PartyPill side={side} />}
          <Text style={s.role}>· not a real person</Text>
        </View>
        <FollowButtons who={who} grow />
      </View>
      {POSTS.filter((post) => post.who === who).map((post) => (
        <View key={post.id} style={s.group}>
          <Row
            who={post.who}
            time={post.time}
            text={post.text}
            id={post.id}
            community={post.community}
            count={post.replies.length}
            onOpen={() => router.push(`/gossip/reply?id=${post.id}`)}
          >
            {post.picture ? <Picture id={post.picture} /> : null}
          </Row>
        </View>
      ))}
    </GossipScreen>
  );
}
