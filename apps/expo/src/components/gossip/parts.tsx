/** The pieces every gossip screen is built from. */
import type { ReactNode } from "react";
import { Image, Pressable, ScrollView, Share, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path, SvgXml } from "react-native-svg";
import { Redirect, useRouter } from "expo-router";

import type { CharacterId, CommunityId, PictureId, Reply } from "./content";
import { FACES, PARTY_ANIMALS, PICTURES } from "./art";
import { CAST, COMMUNITIES } from "./content";
import { HIT_OPTIONS } from "./model";
import { answerHit, toggleFollow, toggleLike, useGossip } from "./store";
import { s, TONE } from "./theme";

/* eslint-disable @typescript-eslint/no-require-imports -- Metro bundles images through require */
const BEYER = require("../../../assets/gossip/beyer.jpg") as number;
const PRESIDENT = require("../../../assets/gossip/president.jpg") as number;
/* eslint-enable @typescript-eslint/no-require-imports */

const GLYPHS = {
  back: "M15 4.5 7.5 12l7.5 7.5",
  chevron: "m9 6 6 6-6 6",
  down: "m6 9 6 6 6-6",
  plus: "M12 5v14M5 12h14",
  menu: "M5 8.500h14M5 15.500h9",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM16 16l4.500 4.500",
  heart:
    "M12 20s-7.500-4.600-8.700-9.400C2.500 7.400 4.600 4.800 7.600 4.800c2 0 3.500 1.100 4.400 2.700.9-1.600 2.400-2.700 4.400-2.700 3 0 5.100 2.600 4.300 5.800C19.500 15.400 12 20 12 20Z",
  comment: "M12 4a8 8 0 1 0 4 15l4.500 1-1.200-4.300A8 8 0 0 0 12 4Z",
  send: "M4 5.500c-.5-1 .4-2 1.500-1.500l14 6.800c1.200.6 1.200 1.800 0 2.400l-14 6.800c-1.1.5-2-.5-1.500-1.500L7 12ZM7 12h8",
  star: "m12 3.500 2.600 5.400 5.900.8-4.300 4.100 1.100 5.800L12 16.800l-5.300 2.800 1.100-5.800-4.300-4.100 5.900-.8Z",
  home: "M4 10.500 12 4l8 6.500V20h-5.500v-5.500h-5V20H4Z",
  person:
    "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM5 20c.5-4 3.400-5.500 7-5.500s6.500 1.500 7 5.500",
  book: "M12 6c-2-1.500-5-1.700-8-1v13c3-.7 6-.5 8 1 2-1.500 5-1.700 8-1V5c-3-.7-6-.5-8 1Zm0 0v13",
};

export function Glyph({
  name,
  size = 24,
  color = TONE.ink,
  fill = "none",
  weight = 1.8,
}: {
  name: keyof typeof GLYPHS;
  size?: number;
  color?: string;
  fill?: string;
  weight?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      <Path
        d={GLYPHS[name]}
        fill={fill}
        stroke={color}
        strokeWidth={weight}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function Face({ who, size = 40 }: { who: CharacterId; size?: number }) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${CAST[who].handle}, AI character`}
      onPress={() => router.push(`/gossip/character?who=${who}`)}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        overflow: "hidden",
      }}
    >
      <SvgXml xml={FACES[who] ?? ""} width={size} height={size} />
    </Pressable>
  );
}

/** Our own donkey and elephant, in place of the party's name. */
export function PartyPill({ side, big }: { side: "d" | "r"; big?: boolean }) {
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={side === "d" ? "Democrat" : "Republican"}
      style={[
        big ? s.pillBig : s.pill,
        { backgroundColor: side === "d" ? TONE.blueParty : TONE.redParty },
      ]}
    >
      <SvgXml
        xml={PARTY_ANIMALS[side]}
        width={big ? 40 : 24}
        height={big ? 30 : 18}
      />
    </View>
  );
}

export function Role({ who }: { who: CharacterId }) {
  const { side } = CAST[who];
  if (side === "n") return <Text style={s.role}>AI narrator</Text>;
  return (
    <View style={s.roleRow}>
      <Text style={s.role}>AI</Text>
      <PartyPill side={side} />
    </View>
  );
}

export function Head({
  who,
  time,
  community,
  author,
}: {
  who: CharacterId;
  time: string;
  community?: CommunityId;
  author?: boolean;
}) {
  const router = useRouter();
  return (
    <View>
      <View style={s.head}>
        <Text style={s.handle} numberOfLines={1}>
          {CAST[who].handle}
        </Text>
        {community ? (
          <Pressable
            accessibilityRole="link"
            onPress={() => router.push(`/gossip?community=${community}`)}
            style={s.tag}
          >
            <Glyph name="chevron" size={12} color={TONE.quiet} weight={2.5} />
            <Text style={s.tagText} numberOfLines={1}>
              {COMMUNITIES[community].emoji} {COMMUNITIES[community].name}
            </Text>
          </Pressable>
        ) : null}
        <Text style={s.time}>{time}</Text>
        {author ? <Text style={s.time}>· Author</Text> : null}
      </View>
      <Role who={who} />
    </View>
  );
}

export function Picture({ id }: { id: PictureId }) {
  return (
    <View style={s.picture}>
      <SvgXml xml={PICTURES[id]} width="100%" height="100%" />
    </View>
  );
}

/** A real official's public portrait, always captioned as not their words. */
export function Portrait({ who }: { who: "beyer" | "president" }) {
  const beyer = who === "beyer";
  return (
    <View>
      <Image
        source={beyer ? BEYER : PRESIDENT}
        accessibilityLabel={
          beyer
            ? "Official portrait of Representative Don Beyer"
            : "Official portrait of President Donald Trump"
        }
        style={s.portrait}
      />
      <Text style={s.caption}>
        {beyer
          ? "Rep. Don Beyer, Virginia Democrat, sponsor of the bill. This is an AI retelling, not his words."
          : "Official portrait of President Donald Trump. These posts are not his words or his view."}
      </Text>
    </View>
  );
}

export function Actions({
  id,
  count,
  onReplies,
  share,
}: {
  id: string;
  count?: number;
  onReplies?: () => void;
  share: string;
}) {
  const liked = useGossip().liked.includes(id);
  return (
    <View style={s.actions}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Like"
        accessibilityState={{ selected: liked }}
        hitSlop={8}
        onPress={() => toggleLike(id)}
      >
        <Glyph
          name="heart"
          color={liked ? TONE.liked : TONE.action}
          fill={liked ? TONE.liked : "none"}
        />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={count ? `${count} replies` : "Replies"}
        hitSlop={8}
        onPress={onReplies}
        style={s.action}
      >
        <Glyph name="comment" color={TONE.action} />
        {count ? <Text style={s.count}>{count}</Text> : null}
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Share"
        hitSlop={8}
        onPress={() => void Share.share({ message: share })}
      >
        <Glyph name="send" color={TONE.action} />
      </Pressable>
    </View>
  );
}

export function PlusFollow({ who }: { who: CharacterId }) {
  const { following } = useGossip();
  if (following.includes(who) || CAST[who].side === "n") return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Follow ${CAST[who].handle}`}
      hitSlop={10}
      onPress={() => toggleFollow(who)}
      style={s.plus}
    >
      <Glyph name="plus" size={12} color="#000" weight={3.5} />
    </Pressable>
  );
}

/** One post in a list: face and thread line on the left, words on the right. */
export function Row({
  line,
  small,
  community,
  author,
  onOpen,
  id,
  count,
  children,
  ...post
}: Reply & {
  id: string;
  line?: boolean;
  small?: boolean;
  community?: CommunityId;
  author?: boolean;
  onOpen?: () => void;
  count?: number;
  children?: ReactNode;
}) {
  return (
    <View style={s.row}>
      <View style={{ width: small ? 30 : 40, alignItems: "center" }}>
        <View>
          <Face who={post.who} size={small ? 30 : 40} />
          {small ? null : <PlusFollow who={post.who} />}
        </View>
        {line ? <View style={s.line} /> : null}
      </View>
      <View style={s.main}>
        <Head
          who={post.who}
          time={post.time}
          community={community}
          author={author}
        />
        <Text
          onPress={onOpen}
          suppressHighlighting
          style={small ? s.textSmall : s.text}
        >
          {post.text}
        </Text>
        {children}
        <Actions
          id={id}
          count={count}
          onReplies={onOpen}
          share={`${CAST[post.who].handle} (AI character): ${post.text}`}
        />
      </View>
    </View>
  );
}

export function HitQuiz() {
  const { hit } = useGossip();
  return (
    <View style={s.quiz}>
      <Text style={s.quizTitle}>Would this hit YOU? I make...</Text>
      {HIT_OPTIONS.map((option, index) => (
        <Pressable
          key={option.label}
          accessibilityRole="button"
          accessibilityState={{ selected: hit === index }}
          onPress={() => answerHit(index)}
          style={[s.option, hit === index && s.optionOn]}
        >
          <Text
            style={[
              s.optionText,
              hit === index && { color: TONE.right },
              hit !== null && hit !== index && { color: TONE.quiet },
            ]}
          >
            {option.label}
            {hit === index ? " ✓" : ""}
          </Text>
        </Pressable>
      ))}
      {hit === null ? null : (
        <Text style={s.why} accessibilityLiveRegion="polite">
          {HIT_OPTIONS[hit]?.answer}
        </Text>
      )}
    </View>
  );
}

export function BillLink() {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push("/gossip/bill")}
      style={s.billLink}
    >
      <Glyph name="book" size={22} />
      <Text style={s.billLinkText}>What the bill actually says</Text>
      <Glyph name="chevron" size={16} weight={2.5} />
    </Pressable>
  );
}

const TABS = [
  { glyph: "home", label: "For you", href: "/gossip" },
  { glyph: "search", label: "The cast", href: "/gossip/cast" },
  { glyph: "heart", label: "Favorites", href: "/gossip?feed=favorites" },
  { glyph: "person", label: "Following", href: "/gossip?feed=following" },
] as const;

function BottomBar() {
  const router = useRouter();
  return (
    <View style={s.bar}>
      {TABS.map((tab) => (
        <Pressable
          key={tab.label}
          accessibilityRole="button"
          accessibilityLabel={tab.label}
          hitSlop={8}
          onPress={() => router.navigate(tab.href)}
          style={s.barItem}
        >
          <Glyph name={tab.glyph} size={28} weight={2} />
        </Pressable>
      ))}
    </View>
  );
}

/**
 * Header and scrolling body. The feed is a design demo, so outside development
 * builds every gossip route sends the reader home.
 */
export function GossipScreen({
  title,
  subtitle,
  left,
  right,
  children,
}: {
  title: ReactNode;
  subtitle?: string;
  left?: ReactNode;
  right?: ReactNode;
  children: ReactNode;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  if (!__DEV__) return <Redirect href="/" />;
  return (
    <View style={[s.screen, { paddingTop: insets.top }]}>
      <View style={s.nav}>
        <View style={s.navSide}>
          {left ?? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back"
              hitSlop={12}
              onPress={() => router.back()}
            >
              <Glyph name="back" size={26} weight={2} />
            </Pressable>
          )}
        </View>
        <View style={s.navTitle}>
          {typeof title === "string" ? (
            <Text accessibilityRole="header" style={s.title}>
              {title}
            </Text>
          ) : (
            title
          )}
          {subtitle ? <Text style={s.subtitle}>{subtitle}</Text> : null}
        </View>
        <View style={[s.navSide, { alignItems: "flex-end" }]}>{right}</View>
      </View>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 90 }}>
        {children}
      </ScrollView>
      <View style={[s.barWrap, { bottom: insets.bottom }]}>
        <BottomBar />
      </View>
    </View>
  );
}
