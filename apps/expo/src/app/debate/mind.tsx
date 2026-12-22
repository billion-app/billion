import { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import { MAX_NOTE_CHARS } from "@acme/validators";

import type { EvidenceView } from "~/components/debate/evidence/evidence-view";
import type { PartNote } from "~/components/debate/PartToggle";
import type { AppTranslation } from "~/hooks/useAppTranslation";
import { recordMindChange } from "~/components/debate/actions";
import { evidenceView } from "~/components/debate/evidence/evidence-view";
import { D, haptic, PressScale } from "~/components/debate/kit";
import { MissingOptionRow } from "~/components/debate/MissingOptionRow";
import {
  chosenParts,
  mindChoices,
  toggleChoice,
} from "~/components/debate/model/mind-parts";
import { PartToggle } from "~/components/debate/PartToggle";
import { ErrorState, M, Skeleton, useAuthorName } from "~/components/debate/ui";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { trpc } from "~/utils/api";

/** The quote's own check, said where it is offered for credit. */
function sourceNote(view: EvidenceView, t: AppTranslation["t"]): PartNote {
  return { text: t(view.state), symbol: view.symbol, verified: view.verified };
}

/** Changed my mind: which parts of the post did it, and an optional note. */
export default function MindRoute() {
  const { postId } = useLocalSearchParams<{ postId: string }>();
  const { t } = useAppTranslation();
  const router = useRouter();
  const authorName = useAuthorName();
  const thread = useQuery(trpc.debate.thread.queryOptions({ postId }));
  const post = thread.data?.post;
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [note, setNote] = useState("");
  const choices = useMemo(
    () => (post ? mindChoices(post.body, post.source) : []),
    [post],
  );
  const parts = chosenParts(choices, chosen);
  const ready = parts.length > 0;
  const name = post ? authorName(post.author) : "";
  const whose = !post
    ? ""
    : post.author.kind === "official"
      ? t(
          post.side === "yes"
            ? "debate.post.title.supporters"
            : post.side === "no"
              ? "debate.post.title.opponents"
              : "debate.post.title.official",
        )
      : post.kind === "argument"
        ? t("debate.post.title.person", { name })
        : t("debate.post.title.reply", { name });

  const submit = () => {
    if (!ready) return;
    recordMindChange(
      { postId, parts, ...(note.trim() ? { note: note.trim() } : {}) },
      t,
    );
    router.back();
  };

  return (
    <View style={styles.sheet}>
      <View style={styles.top}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={8}
          accessibilityRole="button"
          style={styles.side}
        >
          <Text style={styles.cancel}>{t("debate.compose.cancel")}</Text>
        </Pressable>
        <Text style={styles.title} accessibilityRole="header" numberOfLines={2}>
          {t("debate.mind.title")}
        </Text>
        <View style={[styles.side, { alignItems: "flex-end" }]}>
          <PressScale
            onPress={submit}
            disabled={!ready}
            style={[styles.post, !ready && { opacity: 0.35 }]}
            accessibilityRole="button"
            accessibilityState={{ disabled: !ready }}
            accessibilityLabel={t("debate.compose.post")}
          >
            <Text style={styles.postText}>{t("debate.compose.post")}</Text>
          </PressScale>
        </View>
      </View>
      <View style={styles.hair} />
      {post ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          contentContainerStyle={{ padding: M }}
        >
          {post.author.kind === "person" ? (
            <Text style={styles.credit}>
              {t("debate.mind.credit", { name })}
            </Text>
          ) : null}
          <Text style={styles.whose}>{whose}</Text>
          <Text style={styles.hint}>{t("debate.mind.hint")}</Text>
          <View accessibilityRole="list" style={{ marginTop: 4 }}>
            {choices.map((choice) => (
              <PartToggle
                key={choice.key}
                text={choice.text}
                label={choice.label}
                note={
                  choice.check && post.source
                    ? sourceNote(evidenceView(post.source), t)
                    : null
                }
                on={chosen.has(choice.key)}
                onPress={() => {
                  haptic.tap();
                  setChosen((current) => toggleChoice(current, choice.key));
                }}
              />
            ))}
          </View>
          <View style={{ marginTop: 10, marginBottom: 14 }}>
            <MissingOptionRow list="mind" targetId={postId} variant="chip" />
          </View>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder={t("debate.mind.note")}
            placeholderTextColor={D.faint}
            multiline
            maxLength={MAX_NOTE_CHARS}
            selectionColor={D.accent}
            style={styles.note}
            accessibilityLabel={t("debate.mind.note")}
          />
          <Text style={styles.caption}>
            {post.viewer.mindChanged
              ? t("debate.mind.again")
              : t("debate.mind.caption", { name })}
          </Text>
        </ScrollView>
      ) : thread.isError ? (
        <ErrorState
          error={thread.error}
          onRetry={() => void thread.refetch()}
        />
      ) : (
        <View style={{ padding: M }}>
          <Skeleton shape="quote" />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: D.sheet },
  top: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: M,
    paddingTop: 14,
    paddingBottom: 12,
  },
  side: { width: 76 },
  cancel: { color: D.text, fontSize: 16 },
  title: {
    flex: 1,
    textAlign: "center",
    color: D.text,
    fontSize: 16,
    fontWeight: "600",
  },
  post: {
    minWidth: 64,
    height: 34,
    paddingHorizontal: 16,
    borderRadius: 17,
    backgroundColor: D.text,
    alignItems: "center",
    justifyContent: "center",
  },
  postText: { color: "#000", fontSize: 15, fontWeight: "700" },
  hair: { height: StyleSheet.hairlineWidth, backgroundColor: D.hair },
  credit: { color: D.text, fontSize: 15, lineHeight: 21, marginBottom: 12 },
  whose: { color: D.muted, fontSize: 13 },
  hint: { color: D.muted, fontSize: 13, marginTop: 2 },
  note: {
    marginTop: 16,
    minHeight: 64,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#3A3A3C",
    padding: 12,
    color: D.text,
    fontSize: 15,
    lineHeight: 21,
    textAlignVertical: "top",
  },
  caption: { color: D.secondary, fontSize: 13, lineHeight: 18, marginTop: 12 },
});
