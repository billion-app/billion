import type { Href } from "expo-router";
import { Pressable, Text } from "react-native";
import { useRouter } from "expo-router";

import { COMMUNITIES } from "~/components/gossip/content";
import { GossipScreen } from "~/components/gossip/parts";
import { s } from "~/components/gossip/theme";

const FEEDS = [
  { label: "For you", href: "/gossip" },
  { label: "Following", href: "/gossip?feed=following" },
  { label: "Favorites", href: "/gossip?feed=favorites" },
] as const;

export default function GossipCommunities() {
  const router = useRouter();
  const row = (label: string, href: Href) => (
    <Pressable
      key={label}
      accessibilityRole="link"
      onPress={() => router.push(href)}
      style={s.more}
    >
      <Text style={s.moreText}>{label}</Text>
    </Pressable>
  );
  return (
    <GossipScreen title="Communities">
      {Object.entries(COMMUNITIES).map(([id, { name, emoji }]) =>
        row(`${emoji}  ${name}`, `/gossip?community=${id}`),
      )}
      <Text style={[s.role, { paddingHorizontal: 16, paddingTop: 24 }]}>
        Other feeds
      </Text>
      {FEEDS.map((feed) => row(feed.label, feed.href))}
    </GossipScreen>
  );
}
