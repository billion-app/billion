import { Pressable, Text, View } from "react-native";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import { BillLinks } from "~/components/gossip/bill-links";
import { COMMUNITIES } from "~/components/gossip/content";
import { openerFor, postsIn } from "~/components/gossip/model";
import {
  Actions,
  Face,
  GossipScreen,
  Head,
  HitQuiz,
  Picture,
  Portrait,
  Row,
} from "~/components/gossip/parts";
import { s, TONE } from "~/components/gossip/theme";
import { Comment, SortRow } from "~/components/gossip/thread";

export default function GossipThread() {
  const router = useRouter();
  const { community } = useLocalSearchParams<{ community?: string }>();
  const opener = openerFor(community);
  if (!opener) return <Redirect href="/gossip" />;
  const comments = postsIn(opener.community);
  const money = opener.community === "money";
  const { name, emoji } = COMMUNITIES[opener.community];

  return (
    <GossipScreen title="Thread" subtitle="Every account is AI">
      <View style={s.lead}>
        <View style={s.leadWho}>
          <Face who={opener.who} />
          <Head who={opener.who} time={opener.time} />
        </View>
        <Text style={s.leadText}>{opener.text}</Text>
        {money ? (
          <>
            <HitQuiz />
            <Portrait who="beyer" />
            <BillLinks />
          </>
        ) : (
          <>
            {opener.picture ? <Picture id={opener.picture} /> : null}
            <Text style={s.caption}>AI retelling of an example bill.</Text>
          </>
        )}
        <Actions id={opener.id} count={comments.length} share={opener.text} />
      </View>
      <Pressable
        accessibilityRole="link"
        onPress={() => router.push(`/gossip?community=${opener.community}`)}
        style={s.more}
      >
        <Text style={s.moreText}>
          See more like this in {emoji}{" "}
          <Text style={{ color: TONE.link }}>{name}</Text>
        </Text>
      </Pressable>
      <SortRow />
      {comments.map((post, index) => (
        <View key={post.id}>
          {/* The president's desk comes just before the cliffhanger. */}
          {money && index === comments.length - 1 ? (
            <View style={s.group}>
              <Row
                who="taxes"
                time="3m"
                id="money-president"
                text="reminder: even if the House AND Senate say yes, it lands on this desk. signature or veto ✍️"
              >
                <Portrait who="president" />
              </Row>
            </View>
          ) : null}
          <Comment post={post} root={opener.who} />
        </View>
      ))}
    </GossipScreen>
  );
}
