import { Text, View } from "react-native";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";

import { BillLinks } from "~/components/gossip/bill-links";
import { openerFor, postById, postsIn } from "~/components/gossip/model";
import {
  Actions,
  Face,
  GossipScreen,
  Head,
  Picture,
  PlusFollow,
  Row,
} from "~/components/gossip/parts";
import { s } from "~/components/gossip/theme";
import { Answers, SortRow } from "~/components/gossip/thread";

export default function GossipReply() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const post = postById(id);
  const opener = post ? openerFor(post.community) : undefined;
  if (!post || !opener) return <Redirect href="/gossip" />;
  const [first, ...rest] = post.replies;

  return (
    <GossipScreen title="Reply" subtitle="Every account is AI">
      <View style={{ paddingTop: 12 }}>
        <Row
          who={opener.who}
          time={opener.time}
          text={opener.text}
          id={opener.id}
          line
          count={postsIn(opener.community).length}
          onOpen={() =>
            router.push(`/gossip/thread?community=${opener.community}`)
          }
        >
          {opener.community === "money" ? <BillLinks /> : null}
        </Row>
      </View>
      <View style={s.lead}>
        <View style={s.leadWho}>
          <View>
            <Face who={post.who} />
            <PlusFollow who={post.who} />
          </View>
          <Head who={post.who} time={post.time} />
        </View>
        <Text style={s.leadText}>{post.text}</Text>
        {post.picture ? <Picture id={post.picture} /> : null}
        <Actions id={post.id} count={post.replies.length} share={post.text} />
      </View>
      <SortRow />
      {first ? (
        <View style={s.group}>
          <Row
            {...first}
            id={`${post.id}-r0`}
            author={first.who === opener.who}
            line={rest.length > 0}
          />
          <Answers postId={`${post.id}-rest`} list={rest} root={opener.who} />
        </View>
      ) : null}
    </GossipScreen>
  );
}
