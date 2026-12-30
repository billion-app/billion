/** Comments the way Threads nests them: one answer shown, the rest folded. */
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { SvgXml } from "react-native-svg";
import { useRouter } from "expo-router";

import type { CharacterId, Post, Reply } from "./content";
import { FACES } from "./art";
import { Glyph } from "./glyph";
import { Picture, Row } from "./parts";
import { s, TONE } from "./theme";

export function Answers({
  postId,
  list,
  root,
}: {
  postId: string;
  list: Reply[];
  root: CharacterId;
}) {
  const [open, setOpen] = useState(false);
  const [first, ...rest] = list;
  if (!first) return null;
  const shown = open ? list : [first];
  return (
    <>
      {shown.map((reply, index) => (
        <View key={`${postId}-${index}`} style={s.kid}>
          {index === 0 ? <View style={s.elbow} /> : null}
          <Row
            {...reply}
            id={`${postId}-r${index}`}
            small
            author={reply.who === root}
            line={index < shown.length - 1 || (!open && rest.length > 0)}
          />
        </View>
      ))}
      {!open && rest.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => setOpen(true)}
          style={s.showMore}
        >
          <View
            style={{
              width: 20,
              height: 20,
              borderRadius: 10,
              overflow: "hidden",
            }}
          >
            <SvgXml
              xml={FACES[rest[0]?.who ?? ""] ?? ""}
              width={20}
              height={20}
            />
          </View>
          <Glyph name="down" size={14} color={TONE.quiet} weight={3} />
          <Text style={s.role}>Show replies</Text>
        </Pressable>
      ) : null}
    </>
  );
}

export function Comment({ post, root }: { post: Post; root: CharacterId }) {
  const router = useRouter();
  return (
    <View style={s.group}>
      <Row
        who={post.who}
        time={post.time}
        text={post.text}
        id={post.id}
        count={post.replies.length}
        line={post.replies.length > 0}
        onOpen={() => router.push(`/gossip/reply?id=${post.id}`)}
      >
        {post.picture ? <Picture id={post.picture} /> : null}
      </Row>
      <Answers postId={post.id} list={post.replies} root={root} />
    </View>
  );
}

export function SortRow() {
  return (
    <View style={s.sort}>
      <Text style={s.sortText}>Top</Text>
      <Glyph name="down" size={16} weight={2.5} />
    </View>
  );
}
