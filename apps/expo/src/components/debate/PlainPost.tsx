/**
 * A post that is not a reader's claim: the question itself, or an open question
 * from the bill's brief. Set exactly like a claim, with one move: answer it.
 */
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { sf } from "~/styles";
import { D, Glyph } from "./parts";

export function PlainPost({
  mark,
  name,
  tag,
  body,
  count,
  replyLabel,
  onReply,
  heading = false,
  testID,
  onMap,
  mapLabel,
}: {
  /** The 36-point picture on the left. */
  mark: ReactNode;
  name: string;
  tag: string;
  body: string;
  count?: number;
  replyLabel: string;
  onReply: () => void;
  heading?: boolean;
  testID?: string;
  /** The question also opens the drawing of its debate. */
  onMap?: () => void;
  mapLabel?: string;
}) {
  return (
    <View style={s.post}>
      <View style={s.rail}>{mark}</View>
      <View style={s.body}>
        {heading ? (
          // The question is the page's title: the bill sits small above it.
          <>
            <Text style={s.source} numberOfLines={1}>
              {name} · {tag}
            </Text>
            <Text style={s.question} accessibilityRole="header">
              {body}
            </Text>
          </>
        ) : (
          <>
            <View style={s.head}>
              <Text style={s.name} numberOfLines={1}>
                {name}
              </Text>
              <Text style={s.tag}>{tag}</Text>
            </View>
            <Text style={s.words}>{body}</Text>
          </>
        )}
        <View style={s.moves}>
          <Pressable
            style={({ pressed }) => [s.reply, pressed && { opacity: 0.4 }]}
            onPress={onReply}
            hitSlop={{ top: 4, bottom: 4 }}
            accessibilityRole="button"
            accessibilityLabel={replyLabel}
            testID={testID}
          >
            <Glyph name="reply" size={18} color={D.icon} />
            {count ? <Text style={s.count}>{count}</Text> : null}
          </Pressable>
          {onMap ? (
            <Pressable
              style={({ pressed }) => [s.reply, pressed && { opacity: 0.4 }]}
              onPress={onMap}
              hitSlop={{ top: 4, bottom: 4 }}
              accessibilityRole="button"
              accessibilityLabel={mapLabel}
              testID="debate-open-map"
            >
              <Glyph name="map" size={18} color={D.icon} />
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
}

// The same measures as `ClaimPost`, so the two sit in one column.
const s = StyleSheet.create({
  post: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: D.page,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.line,
  },
  rail: { width: 36, alignItems: "center" },
  body: { flex: 1 },
  head: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 20 },
  name: {
    ...sf.semibold,
    flexShrink: 1,
    fontSize: 15,
    lineHeight: 20,
    color: D.name,
  },
  tag: { ...sf.medium, fontSize: 15, color: D.soft },
  words: {
    ...sf.medium,
    fontSize: 15,
    lineHeight: 21,
    color: D.text,
    marginTop: 2,
  },
  moves: {
    flexDirection: "row",
    gap: 0,
    marginTop: 4,
    marginLeft: -8,
    marginBottom: -8,
  },
  source: { ...sf.medium, fontSize: 13, lineHeight: 18, color: D.soft },
  question: {
    ...sf.bold,
    fontSize: 22,
    lineHeight: 27,
    letterSpacing: -0.3,
    color: D.name,
    marginTop: 2,
  },
  reply: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 36,
    minWidth: 36,
    paddingHorizontal: 8,
  },
  count: { ...sf.medium, fontSize: 15, color: D.soft },
});
