/** How many skips of the lessons are left, and what to do when none are. */
import { Fragment } from "react";
import { Text, View } from "react-native";

import type { Lesson } from "./flow";
import { D, PressScale } from "~/components/debate/kit";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { s } from "./parts";

export interface Skips {
  left: number;
  max: number;
  lessonsToDo: readonly string[];
}

/** Quiet note under the skip button; the check itself is never limited. */
export function SkipsLeft({ left }: { left: number }) {
  const { t } = useAppTranslation();
  return (
    <Text
      style={[s.small, { textAlign: "center", marginTop: 2 }]}
      accessibilityLiveRegion="polite"
    >
      {t("skillsCheck.skips.left", { count: left })}
    </Text>
  );
}

/** The lessons that open the check again, each with its own Start. */
export function NoSkips({
  skips,
  lessons,
  onStart,
}: {
  skips: Skips;
  lessons: readonly Lesson[];
  onStart: (lessonId: string) => void;
}) {
  const { t } = useAppTranslation();
  const todo = skips.lessonsToDo.flatMap((id) => {
    const lesson = lessons.find((l) => l.id === id);
    return lesson ? [lesson] : [];
  });
  return (
    <View style={{ gap: 14 }}>
      <View style={{ gap: 4 }}>
        <Text style={s.h1} accessibilityRole="header">
          {t("skillsCheck.skips.noneTitle")}
        </Text>
        <Text style={s.muted}>{t("skillsCheck.skips.noneBody")}</Text>
      </View>
      <View style={s.list}>
        {todo.map((lesson, i) => (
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
                accessibilityLabel={t("skillsCheck.skips.startLesson", {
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
