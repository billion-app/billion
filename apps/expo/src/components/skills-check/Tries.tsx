/** How many tries are left, and what to do when none are. */
import { Fragment } from "react";
import { Text, View } from "react-native";

import type { Lesson } from "./flow";
import { D, PressScale } from "~/components/debate/kit";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { s } from "./parts";

export interface Tries {
  left: number;
  max: number;
  refillLessons: readonly string[];
}

export function TriesLeft({ left }: { left: number }) {
  const { t } = useAppTranslation();
  return (
    <Text
      style={[s.small, { textAlign: "center", marginBottom: 6 }]}
      accessibilityLiveRegion="polite"
    >
      {t("skillsCheck.tries.left", { count: left })}
    </Text>
  );
}

/** Lessons that give the tries back, each with its own Start. */
export function NoTries({
  tries,
  lessons,
  onStart,
}: {
  tries: Tries;
  lessons: readonly Lesson[];
  onStart: (lessonId: string) => void;
}) {
  const { t } = useAppTranslation();
  const refills = tries.refillLessons.flatMap((id) => {
    const lesson = lessons.find((l) => l.id === id);
    return lesson ? [lesson] : [];
  });
  return (
    <View style={{ gap: 14 }}>
      <View style={{ gap: 4 }}>
        <Text style={s.h1} accessibilityRole="header">
          {t("skillsCheck.tries.noneTitle", { count: tries.max })}
        </Text>
        <Text style={s.muted}>{t("skillsCheck.tries.noneBody")}</Text>
      </View>
      <View style={s.list}>
        {refills.map((lesson, i) => (
          <Fragment key={lesson.id}>
            {i > 0 ? <View style={s.hairline} /> : null}
            <View style={[s.listRow, { alignItems: "center" }]}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={s.body}>{lesson.title}</Text>
                <Text style={s.small}>{lesson.gloss}</Text>
              </View>
              <PressScale
                onPress={() => onStart(lesson.id)}
                accessibilityRole="button"
                accessibilityLabel={t("skillsCheck.tries.startLesson", {
                  lesson: lesson.title,
                })}
                style={{
                  minHeight: 44,
                  minWidth: 64,
                  paddingHorizontal: 16,
                  borderRadius: 22,
                  backgroundColor: D.accent,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text
                  style={{
                    color: D.onAccent,
                    fontSize: 16,
                    fontWeight: "600",
                  }}
                  maxFontSizeMultiplier={1.8}
                >
                  {t("skillsCheck.intro.start")}
                </Text>
              </PressScale>
            </View>
          </Fragment>
        ))}
      </View>
    </View>
  );
}
