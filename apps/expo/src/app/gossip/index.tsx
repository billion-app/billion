import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";

import type { CommunityId, Opener, Post } from "~/components/gossip/content";
import type { Feed } from "~/components/gossip/model";
import { BillLinks } from "~/components/gossip/bill-links";
import { COMMUNITIES, OPENERS, POSTS } from "~/components/gossip/content";
import { Glyph } from "~/components/gossip/glyph";
import { replyCount, shuffled } from "~/components/gossip/model";
import {
  GossipScreen,
  HitQuiz,
  Picture,
  Portrait,
  Row,
} from "~/components/gossip/parts";
import { useGossip } from "~/components/gossip/store";
import { s } from "~/components/gossip/theme";

const isOpener = (item: Opener | Post): item is Opener => !("replies" in item);

/** The bill everyone starts with, then everything else in a fresh order. */
const mix = () => {
  const [first, ...others] = OPENERS;
  return [
    ...(first ? [first] : []),
    ...shuffled<Opener | Post>([...others, ...POSTS]),
  ];
};

export default function GossipFeed() {
  const router = useRouter();
  const params = useLocalSearchParams<{ community?: string; feed?: Feed }>();
  const { following, favorites } = useGossip();
  const [order] = useState(mix);
  const community =
    params.community && Object.hasOwn(COMMUNITIES, params.community)
      ? (params.community as CommunityId)
      : undefined;
  const people =
    params.feed === "following"
      ? following
      : params.feed === "favorites"
        ? favorites
        : undefined;
  const items = order.filter(
    (item) =>
      (!community || item.community === community) &&
      (!people || people.includes(item.who)),
  );
  const title = community
    ? COMMUNITIES[community].name
    : params.feed === "following"
      ? "Following"
      : params.feed === "favorites"
        ? "Favorites"
        : "the tea";

  return (
    <GossipScreen
      title={title}
      left={
        community || people ? undefined : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Communities"
            hitSlop={12}
            onPress={() => router.push("/gossip/communities")}
          >
            <Glyph name="menu" size={28} weight={2.4} />
          </Pressable>
        )
      }
      right={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="The cast"
          hitSlop={12}
          onPress={() => router.push("/gossip/cast")}
        >
          <Glyph name="search" size={26} weight={2} />
        </Pressable>
      }
    >
      {items.length === 0 ? (
        <Text style={[s.leadText, { paddingHorizontal: 16 }]}>
          Nobody here yet.
        </Text>
      ) : null}
      {items.map((item) => (
        <View key={item.id} style={s.group}>
          {isOpener(item) ? (
            <Row
              who={item.who}
              time={item.time}
              text={item.text}
              id={item.id}
              community={item.community}
              count={replyCount(item.community)}
              onOpen={() =>
                router.push(`/gossip/thread?community=${item.community}`)
              }
            >
              {item.community === "money" ? (
                <>
                  <HitQuiz />
                  <Portrait who="beyer" />
                  <BillLinks />
                </>
              ) : (
                <>
                  {item.picture ? <Picture id={item.picture} /> : null}
                  <Text style={s.caption}>
                    AI retelling of an example bill.
                  </Text>
                </>
              )}
            </Row>
          ) : (
            <Row
              who={item.who}
              time={item.time}
              text={item.text}
              id={item.id}
              community={item.community}
              count={item.replies.length}
              onOpen={() => router.push(`/gossip/reply?id=${item.id}`)}
            >
              {item.picture ? <Picture id={item.picture} /> : null}
            </Row>
          )}
        </View>
      ))}
    </GossipScreen>
  );
}
