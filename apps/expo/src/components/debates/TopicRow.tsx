/**
 * One debate, laid out like a thread in Threads: the question as the post, each
 * side's case as a reply under it, and a row of symbols.
 */
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";

import type { RouterOutputs } from "~/utils/api";
import type { Reason, SignalKind } from "~/utils/feed-rank";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { recordSignal } from "~/hooks/useFeedSignals";
import { useSavedDebates } from "~/hooks/useSavedDebates";
import { trpc } from "~/utils/api";
import { appShareUrl, shareLink } from "~/utils/share";
import { Cases } from "../debate/Cases";
import { FlipScore } from "../debate/FlipScore";
import { Glyph } from "../debate/glyphs";
import { D, haptic } from "../debate/kit";
import { Mascot } from "../debate/Mascot";
import { debateProblem, problemCopy } from "../debate/model/problems";
import { toast } from "../debate/store";
import {
  measureSubject,
  plainTitle,
  useMeasureRecord,
} from "../debate/useMeasureSubject";
import { SubjectArt } from "../viz/SubjectArt";
import { ReadSource } from "./ReadSource";

export type DebateTopic = RouterOutputs["debate"]["topics"][number];

const AVATAR = 40;
const FACE = 18;
/** Threads tints its post symbols softer than its text. */
const SYMBOL = "#CCCCCC";

const REASON = {
  replies: "debatesTab.why.replies",
  unfinished: "debatesTab.why.unfinished",
  similar: "debatesTab.why.similar",
  different: "debatesTab.why.different",
} as const;

export function openTopic(
  router: ReturnType<typeof useRouter>,
  { open: to }: DebateTopic,
) {
  if (to.kind === "debate")
    router.push({ pathname: "/debate/[id]", params: { id: to.id } });
  else
    router.push({
      pathname: "/debate/measure/[number]/[cruxId]",
      params: {
        number: to.number,
        cruxId: to.cruxId,
        electionDate: to.electionDate,
      },
    });
}

export function TopicRow({
  topic,
  reason = null,
  onWrite,
  compact,
}: {
  topic: DebateTopic;
  reason?: Reason | null;
  /** Adds the reader's own take to this question. */
  onWrite?: (debateId: string) => void;
  /** Leaves out each side’s case, for a preview. */
  compact?: boolean;
}) {
  const { t, language } = useAppTranslation();
  const router = useRouter();
  const measure = topic.source.kind === "measure";
  const name = measure
    ? t("debatesTab.prop", { number: topic.source.number })
    : topic.source.number;
  const detail = !measure
    ? t("debate.bill.question")
    : compact
      ? t("debatesTab.ballot")
      : t("debatesTab.voterGuide");
  const posts = topic.argumentCount + topic.replyCount;

  const record = useMeasureRecord(measure ? topic.source.number : undefined);
  const subject = measureSubject(record, topic.question);
  const title = record
    ? plainTitle(record.displayTitle ?? record.title)
    : topic.question;

  const note = (kind: SignalKind) =>
    recordSignal({ kind, key: topic.key, subject });

  const open = () => {
    note("open");
    openTopic(router, topic);
  };

  const [savedKeys, toggleSaved] = useSavedDebates();
  const saved = savedKeys.has(topic.key);
  const [asking, setAsking] = useState(false);

  const queryClient = useQueryClient();
  /** A ballot question has no stored debate until it is first opened. */
  const withDebate = async (then: (id: string) => void) => {
    haptic.tap();
    const to = topic.open;
    try {
      then(
        to.kind === "debate"
          ? to.id
          : (
              await queryClient.fetchQuery(
                trpc.debate.forCrux.queryOptions({
                  number: to.number,
                  cruxId: to.cruxId,
                  electionDate: to.electionDate,
                }),
              )
            ).id,
      );
    } catch (error) {
      toast.show({ message: t(problemCopy(debateProblem(error), false)) });
    }
  };

  const billId = topic.key.startsWith("bill:") ? topic.key.slice(5) : null;
  const read = () => {
    haptic.tap();
    note("expand");
    if (billId)
      router.push({ pathname: "/article-detail", params: { id: billId } });
    else
      router.push({
        pathname: "/proposition-detail",
        params: { number: topic.source.number },
      });
  };
  const write = () => {
    note("write");
    if (onWrite) void withDebate(onWrite);
  };
  const map = () => {
    note("map");
    void withDebate((debateId) =>
      router.push({ pathname: "/debate/map", params: { debateId } }),
    );
  };
  // Sharing is left out of the ranking on purpose.
  const send = () =>
    void withDebate((id) => {
      const url = appShareUrl({ kind: "debate", id }, "debate", language);
      if (url)
        void shareLink(url, title, {
          content_id: id,
          content_type: "debate",
          surface: "debate",
        });
    });
  const save = () => {
    haptic.tap();
    if (!saved) note("save");
    void toggleSaved(topic.key);
  };
  const tune = (kind: "more" | "less") => {
    haptic.tap();
    note(kind);
    setAsking(false);
    toast.show({ message: t("debatesTab.tuned") });
  };

  return (
    <Pressable
      onPress={open}
      style={({ pressed }) => [s.row, pressed && s.pressed]}
      accessibilityRole="button"
      accessibilityLabel={[title, name, detail].join(". ")}
      testID="debate-topic"
    >
      <View style={s.rail}>
        <View>
          <SubjectArt subject={subject} seed={topic.key} style={s.avatar} />
          {onWrite ? (
            <Pressable
              onPress={write}
              style={s.plus}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t("debatesTab.addTake")}
            >
              <Glyph name="plus" size={13} color="#000000" />
            </Pressable>
          ) : null}
        </View>
        <View style={s.thread} />
        {topic.people.length ? (
          <View style={s.faces}>
            {topic.people.map((person, index) => (
              <View key={person.id} style={[s.face, index > 0 && s.overlapped]}>
                <Mascot name={person.name} mascot={person.mascot} size={FACE} />
              </View>
            ))}
          </View>
        ) : null}
      </View>
      <View style={s.main}>
        <View style={s.headRow}>
          <Text style={s.head} numberOfLines={1} maxFontSizeMultiplier={1.6}>
            <Text style={s.name}>{name}</Text>
            <Text style={s.detail}> {detail}</Text>
          </Text>
          <Pressable
            onPress={() => setAsking(!asking)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={t("debatesTab.options")}
          >
            <Text style={s.dots}>•••</Text>
          </Pressable>
        </View>
        <Text style={s.title} maxFontSizeMultiplier={1.6}>
          {title}
        </Text>
        {compact ? null : (
          <Cases
            pro={record?.proArguments}
            con={record?.conArguments}
            onExpand={() => note("expand")}
          />
        )}
        {compact || !topic.flips ? null : (
          <FlipScore yes={topic.flips.yes} no={topic.flips.no} />
        )}
        <ReadSource name={name} onPress={read} />
        <View style={s.moves}>
          <Pressable
            onPress={open}
            style={s.move}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={t("debate.posts", { count: posts })}
          >
            <Glyph name="reply" size={20} color={SYMBOL} />
            {posts ? (
              <Text style={s.count} maxFontSizeMultiplier={1.4}>
                {posts}
              </Text>
            ) : null}
          </Pressable>
          {(
            [
              ["map", "debatesTab.map", map],
              ["toss", "debatesTab.send", send],
            ] as const
          ).map(([glyph, label, press]) => (
            <Pressable
              key={glyph}
              onPress={press}
              style={s.move}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={t(label)}
            >
              <Glyph name={glyph} size={20} color={SYMBOL} />
            </Pressable>
          ))}
          <Pressable
            onPress={save}
            style={s.move}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityState={{ selected: saved }}
            accessibilityLabel={t("debatesTab.save")}
          >
            <Glyph name="bookmark" size={20} color={SYMBOL} filled={saved} />
          </Pressable>
        </View>
        {asking ? (
          <View style={s.ask}>
            <Text style={s.askText}>
              {reason ? t(REASON[reason]) : t("debatesTab.askMore")}
            </Text>
            <View style={s.askRow}>
              {(["more", "less"] as const).map((kind) => (
                <Pressable
                  key={kind}
                  onPress={() => tune(kind)}
                  style={({ pressed }) => [s.askButton, pressed && s.pressed]}
                  accessibilityRole="button"
                >
                  <Text style={s.askLabel}>
                    {t(
                      kind === "more"
                        ? "debatesTab.seeMore"
                        : "debatesTab.seeLess",
                    )}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: 10,
    paddingLeft: 10,
    paddingRight: 14,
    paddingTop: 24,
    paddingBottom: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.hair,
  },
  pressed: { opacity: 0.6 },
  rail: { width: AVATAR + 2, alignItems: "center" },
  avatar: { width: AVATAR, height: AVATAR, borderRadius: AVATAR / 2 },
  plus: {
    position: "absolute",
    right: -4,
    bottom: -3,
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: D.bg,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  thread: {
    flex: 1,
    width: 2,
    borderRadius: 1,
    backgroundColor: D.thread,
    marginTop: 8,
    marginBottom: 6,
  },
  faces: { flexDirection: "row", marginBottom: 6 },
  face: { borderRadius: FACE / 2, borderWidth: 1.5, borderColor: D.bg },
  overlapped: { marginLeft: -8 },
  main: { flex: 1, minWidth: 0 },
  headRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  head: { flex: 1, lineHeight: 20 },
  name: { color: D.name, fontSize: 15, fontWeight: "600" },
  detail: { color: D.muted, fontSize: 15 },
  dots: { color: D.muted, fontSize: 11, letterSpacing: 1 },
  why: { color: D.muted, fontSize: 14, lineHeight: 19 },
  title: {
    color: D.name,
    fontSize: 18,
    fontWeight: "600",
    lineHeight: 25,
    marginTop: 8,
  },
  moves: { flexDirection: "row", gap: 16, marginTop: 20, marginLeft: -8 },
  move: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    minWidth: 36,
    height: 36,
    paddingHorizontal: 8,
  },
  count: { color: D.muted, fontSize: 13 },
  ask: {
    backgroundColor: D.card,
    borderRadius: 16,
    padding: 14,
    marginTop: 4,
    marginBottom: 8,
    gap: 12,
  },
  askText: { color: D.text, fontSize: 15, fontWeight: "600" },
  askRow: { flexDirection: "row", gap: 8 },
  askButton: {
    flex: 1,
    alignItems: "center",
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "#3A3A3D",
    paddingVertical: 9,
  },
  askLabel: { color: D.text, fontSize: 14, fontWeight: "600" },
});
