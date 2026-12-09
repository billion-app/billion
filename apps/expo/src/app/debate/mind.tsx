import { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  withTiming,
} from "react-native-reanimated";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import { MAX_NOTE_CHARS } from "@acme/validators";

import { recordMindChange } from "~/components/debate/actions";
import {
  D,
  DebateSymbol,
  DURATION,
  haptic,
  PressScale,
  SYMBOL,
} from "~/components/debate/kit";
import {
  chosenParts,
  mindChoices,
  toggleChoice,
} from "~/components/debate/model/mind-parts";
import { ErrorState, M, Skeleton, useAuthorName } from "~/components/debate/ui";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { trpc } from "~/utils/api";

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
  const whose = post
    ? post.kind === "argument"
      ? t("debate.post.title.person", { name })
      : t("debate.post.title.reply", { name })
    : "";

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
          contentContainerStyle={{ padding: M }}
        >
          <Text style={styles.whose}>{whose}</Text>
          <Text style={styles.hint}>{t("debate.mind.hint")}</Text>
          <View accessibilityRole="list" style={{ marginTop: 4 }}>
            {choices.map((choice) => (
              <Part
                key={choice.key}
                text={choice.text}
                label={choice.label}
                on={chosen.has(choice.key)}
                onPress={() => {
                  haptic.tap();
                  setChosen((current) => toggleChoice(current, choice.key));
                }}
              />
            ))}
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

function Part({
  text,
  label,
  on,
  onPress,
}: {
  text: string;
  label: string | null;
  on: boolean;
  onPress: () => void;
}) {
  const ring = useAnimatedStyle(() => ({
    backgroundColor: withTiming(on ? D.accent : "transparent", {
      duration: DURATION.press,
    }),
    borderColor: withTiming(on ? D.accent : "#636366", {
      duration: DURATION.press,
    }),
  }));
  return (
    <PressScale
      onPress={onPress}
      scaleTo={0.98}
      style={styles.part}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label ? `${text}. ${label}` : text}
    >
      <Animated.View style={[styles.check, ring]}>
        {on ? (
          <DebateSymbol
            name={SYMBOL.check}
            size={12}
            color="#000"
            weight="bold"
          />
        ) : null}
      </Animated.View>
      <Text style={styles.partText}>
        {label ? `“${text}” ` : text}
        {label ? <Text style={styles.partLabel}>{label}</Text> : null}
      </Text>
    </PressScale>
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
  whose: { color: D.muted, fontSize: 13 },
  hint: { color: D.muted, fontSize: 13, marginTop: 2 },
  part: {
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
    padding: 12,
    marginTop: 8,
    borderRadius: 12,
    backgroundColor: D.card,
  },
  check: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  partText: { flex: 1, color: D.text, fontSize: 15, lineHeight: 21 },
  partLabel: { color: D.muted, fontSize: 13 },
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
  caption: { color: D.muted, fontSize: 13, lineHeight: 18, marginTop: 12 },
});
