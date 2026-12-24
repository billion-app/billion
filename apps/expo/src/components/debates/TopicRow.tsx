/**
 * One debate, laid out like a post in Threads: a round picture on the left, a
 * bold name with grey detail, the question as plain text, a row of symbols,
 * and a line under the picture down to the faces of who is arguing.
 */
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";

import type { RouterOutputs } from "~/utils/api";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { useSavedDebates } from "~/hooks/useSavedDebates";
import { trpc } from "~/utils/api";
import { appShareUrl, shareLink } from "~/utils/share";
import { Glyph } from "../debate/glyphs";
import { D, haptic } from "../debate/kit";
import { Mascot } from "../debate/Mascot";
import { debateProblem, problemCopy } from "../debate/model/problems";
import { toast } from "../debate/store";
import { useMeasureSubject } from "../debate/useMeasureSubject";
import { SubjectArt } from "../viz/SubjectArt";

export type DebateTopic = RouterOutputs["debate"]["topics"][number];

const AVATAR = 36;
const FACE = 16;

export function TopicRow({ topic }: { topic: DebateTopic }) {
  const { t, language } = useAppTranslation();
  const router = useRouter();
  const measure = topic.source.kind === "measure";
  const name = measure
    ? t("debatesTab.prop", { number: topic.source.number })
    : topic.source.number;
  const detail = measure ? t("debatesTab.ballot") : t("debate.bill.question");
  const posts = topic.argumentCount + topic.replyCount;

  const open = () => {
    const to = topic.open;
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
  };

  const subject = useMeasureSubject(
    measure ? topic.source.number : undefined,
    topic.question,
  );

  const [savedKeys, toggleSaved] = useSavedDebates();
  const saved = savedKeys.has(topic.key);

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

  const map = () =>
    void withDebate((debateId) =>
      router.push({ pathname: "/debate/map", params: { debateId } }),
    );
  const send = () =>
    void withDebate((id) => {
      const url = appShareUrl({ kind: "debate", id }, "debate", language);
      if (url)
        void shareLink(url, topic.question, {
          content_id: id,
          content_type: "debate",
          surface: "debate",
        });
    });

  return (
    <Pressable
      onPress={open}
      style={({ pressed }) => [s.row, pressed && s.pressed]}
      accessibilityRole="button"
      accessibilityLabel={[topic.question, name, detail].join(". ")}
      testID="debate-topic"
    >
      <View style={s.rail}>
        {/* The subject's drawing, small: the number is already in the name. */}
        <SubjectArt subject={subject} seed={topic.key} style={s.avatar} />
        {topic.people.length ? (
          <>
            <View style={s.thread} />
            <View style={s.faces}>
              {topic.people.map((person, index) => (
                <View
                  key={person.id}
                  style={[s.face, index > 0 && s.overlapped]}
                >
                  <Mascot
                    name={person.name}
                    mascot={person.mascot}
                    size={FACE}
                  />
                </View>
              ))}
            </View>
          </>
        ) : null}
      </View>
      <View style={s.main}>
        <Text style={s.head} numberOfLines={1} maxFontSizeMultiplier={1.6}>
          <Text style={s.name}>{name}</Text>
          <Text style={s.detail}> {detail}</Text>
        </Text>
        <Text style={s.question} maxFontSizeMultiplier={1.6}>
          {topic.question}
        </Text>
        <SubjectArt subject={subject} seed={topic.key} style={s.picture} />
        <View style={s.moves}>
          <View style={s.move}>
            <Glyph name="reply" size={22} color={D.text} />
            {posts ? (
              <Text style={s.count} maxFontSizeMultiplier={1.4}>
                {posts}
              </Text>
            ) : null}
          </View>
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
              <Glyph name={glyph} size={22} color={D.text} />
            </Pressable>
          ))}
          <Pressable
            onPress={() => {
              haptic.tap();
              void toggleSaved(topic.key);
            }}
            style={s.move}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityState={{ selected: saved }}
            accessibilityLabel={t("debatesTab.save")}
          >
            <Glyph name="bookmark" size={22} color={D.text} filled={saved} />
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.hair,
  },
  pressed: { opacity: 0.6 },
  rail: { width: AVATAR, alignItems: "center" },
  avatar: { width: AVATAR, height: AVATAR, borderRadius: AVATAR / 2 },
  thread: {
    flex: 1,
    width: 2,
    borderRadius: 1,
    backgroundColor: D.thread,
    marginTop: 8,
  },
  faces: { flexDirection: "row", marginTop: 6, marginBottom: 4 },
  face: { borderRadius: FACE / 2, borderWidth: 1.5, borderColor: D.bg },
  overlapped: { marginLeft: -6 },
  main: { flex: 1, minWidth: 0 },
  head: { lineHeight: 20 },
  name: { color: D.name, fontSize: 15, fontWeight: "600" },
  detail: { color: D.muted, fontSize: 15 },
  question: { color: D.text, fontSize: 15, lineHeight: 21, marginTop: 1 },
  picture: { marginTop: 10, aspectRatio: 16 / 11, borderRadius: 14 },
  moves: { flexDirection: "row", gap: 6, marginTop: 6, marginLeft: -8 },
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
});
