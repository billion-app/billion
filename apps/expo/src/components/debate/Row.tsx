/**
 * The pieces every post row shares in Nacho's look: the picture with the
 * thread line and the faces of who replied under it, and the row of familiar
 * symbols (agree, disagree, reply) with one status line at its end.
 */
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import type { DebateMascot, SourceQuote } from "@acme/validators";

import type { Standing } from "./model/standing";
import type { Author } from "./ui";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { usePosition } from "./actions";
import { Glyph } from "./glyphs";
import { D } from "./kit";
import { Mascot } from "./Mascot";
import { Avatar } from "./ui";

export interface Replier {
  id: string;
  name: string;
  mascot: DebateMascot | null;
}

/** The writer's picture, and under it the line down to who replied. */
export function Rail({
  author,
  repliers = [],
  size = 36,
  dim,
}: {
  author: Author;
  repliers?: readonly Replier[];
  size?: number;
  dim?: boolean;
}) {
  const faces = repliers.slice(0, 3);
  return (
    <View style={[s.rail, { width: size }, dim && s.dim]}>
      <Avatar author={author} size={size} />
      {faces.length ? (
        <>
          <View style={s.thread} />
          <View style={s.faces}>
            {faces.map((person, index) => (
              <View
                key={person.id}
                style={[s.miniFace, index > 0 && { marginLeft: -8 }]}
              >
                <View style={s.miniTile}>
                  <Mascot
                    name={person.name}
                    mascot={person.mascot}
                    size={MINI}
                  />
                </View>
              </View>
            ))}
          </View>
        </>
      ) : null}
    </View>
  );
}

const MINI = 18;

function Move({
  glyph,
  label,
  hint,
  privately,
  compact,
  selected,
  count,
  onPress,
  testID,
}: {
  glyph: Parameters<typeof Glyph>[0]["name"];
  label: string;
  hint?: string;
  /** A lock after the selected label: only the reader sees this. */
  privately?: boolean;
  /** Keep the selected label off, where the row has no room for it. */
  compact?: boolean;
  selected?: boolean;
  count?: number;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={selected === undefined ? undefined : { selected }}
      hitSlop={{ top: 4, bottom: 4 }}
      testID={testID}
      style={({ pressed }) => [s.move, pressed && { opacity: 0.4 }]}
    >
      <Glyph name={glyph} size={18} color={D.text} />
      {selected ? (
        <>
          {compact ? null : (
            <Text style={s.moveText} maxFontSizeMultiplier={1.6}>
              {label}
            </Text>
          )}
          {privately ? <Glyph name="lock" size={13} color={D.soft} /> : null}
        </>
      ) : null}
      {count ? (
        <Text style={s.count} maxFontSizeMultiplier={1.6}>
          {count}
        </Text>
      ) : null}
    </Pressable>
  );
}

/**
 * Agree and disagree record where the reader stands, privately: nobody else
 * sees them, nothing counts or orders by them. Hidden on the reader's own post.
 */
export function Thumbs({
  postId,
  position,
  compact,
}: {
  postId: string;
  position: boolean | null;
  /** List rows show the held thumb and its lock without "You agree". */
  compact?: boolean;
}) {
  const { t } = useAppTranslation();
  const hold = usePosition();
  const agrees = position === true;
  const disagrees = position === false;
  return (
    <>
      <Move
        glyph={agrees ? "holdOn" : "hold"}
        label={t(agrees ? "debate.position.youAgree" : "debate.position.agree")}
        hint={t("debate.position.private")}
        privately
        compact={compact}
        selected={agrees}
        onPress={() => hold(postId, agrees ? null : true)}
        testID={`debate-agree-${postId}`}
      />
      <Move
        glyph={disagrees ? "rejectOn" : "reject"}
        label={t(
          disagrees
            ? "debate.position.youDisagree"
            : "debate.position.disagree",
        )}
        hint={t("debate.position.private")}
        privately
        compact={compact}
        selected={disagrees}
        onPress={() => hold(postId, disagrees ? null : false)}
        testID={`debate-disagree-${postId}`}
      />
    </>
  );
}

export function ReplyMove({
  count,
  onPress,
  postId,
}: {
  count: number;
  onPress: () => void;
  postId: string;
}) {
  const { t } = useAppTranslation();
  return (
    <Move
      glyph="reply"
      count={count}
      label={
        count
          ? `${t("debate.reply")}. ${t("debate.responses", { count })}`
          : t("debate.reply")
      }
      onPress={onPress}
      testID={`debate-reply-${postId}`}
    />
  );
}

/** "2 waiting on you" in amber, or "1 challenge unanswered" in red. */
export function StandingNote({ standing }: { standing: Standing | null }) {
  const { t } = useAppTranslation();
  if (!standing) return null;
  return (
    <Text
      style={[s.note, { color: standing.tone === "owed" ? D.owed : D.danger }]}
      numberOfLines={2}
      maxFontSizeMultiplier={1.6}
    >
      {standing.tone === "owed"
        ? t("debate.waiting", { count: standing.count })
        : t("debate.unanswered", { count: standing.count })}
    </Text>
  );
}

/** The row of moves under a post's words; `children` sit after the symbols. */
export function MoveRow({
  children,
  end,
}: {
  children: ReactNode;
  end?: ReactNode;
}) {
  return (
    <View style={s.moves}>
      {children}
      {end ? <View style={s.end}>{end}</View> : null}
    </View>
  );
}

/** A source Billion found on its page: "✓ Prop 43's text". */
export function CheckedPill({ source }: { source: SourceQuote | null }) {
  if (source?.check !== "checked") return null;
  return (
    <View style={s.pill} accessibilityElementsHidden>
      <Glyph name="checked" size={13} color={D.text} />
      <Text style={s.pillText} numberOfLines={1} maxFontSizeMultiplier={1.4}>
        {source.label}
      </Text>
    </View>
  );
}

/** "Proof asked": an open request for proof on this post. */
export function ProofAskedPill() {
  const { t } = useAppTranslation();
  return (
    <View style={[s.pill, s.dashed]}>
      <Text style={s.pillText} numberOfLines={1} maxFontSizeMultiplier={1.4}>
        {t("debate.proofAsked")}
      </Text>
    </View>
  );
}

export const rowStyles = StyleSheet.create({
  post: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  body: { flex: 1, minWidth: 0 },
  head: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  /** The name never gives way; what follows it wraps below. */
  who: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    columnGap: 6,
    rowGap: 4,
    minHeight: 20,
  },
  name: { color: D.name, fontSize: 15, lineHeight: 20, fontWeight: "600" },
  side: { fontSize: 15, lineHeight: 20, fontWeight: "500" },
  origin: { color: D.soft, fontSize: 13, lineHeight: 20, fontWeight: "500" },
  right: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 20 },
  age: { color: D.soft, fontSize: 15, fontWeight: "500" },
  words: {
    color: D.text,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: "500",
    marginTop: 2,
  },
});

const s = StyleSheet.create({
  dim: { opacity: 0.5 },
  rail: { alignItems: "center" },
  thread: {
    flex: 1,
    width: 2,
    borderRadius: 1,
    backgroundColor: D.thread,
    marginTop: 6,
  },
  faces: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 22,
  },
  miniFace: { borderRadius: 7, borderWidth: 1.5, borderColor: D.bg },
  miniTile: {
    width: MINI,
    height: MINI,
    borderRadius: MINI * 0.28,
    overflow: "hidden",
  },
  moves: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    marginLeft: -8,
    marginTop: 4,
    marginBottom: -8,
  },
  move: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minWidth: 36,
    height: 36,
    paddingHorizontal: 8,
  },
  moveText: { color: D.text, fontSize: 13, fontWeight: "600" },
  count: { color: D.soft, fontSize: 15, fontWeight: "500" },
  end: { flex: 1, minWidth: 120, alignItems: "flex-end", paddingLeft: 8 },
  note: { fontSize: 13, fontWeight: "500", textAlign: "right" },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    height: 22,
    paddingHorizontal: 8,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: D.edge,
    flexShrink: 1,
  },
  dashed: { borderStyle: "dashed" },
  pillText: {
    color: D.soft,
    fontSize: 13,
    fontWeight: "500",
    flexShrink: 1,
  },
});
