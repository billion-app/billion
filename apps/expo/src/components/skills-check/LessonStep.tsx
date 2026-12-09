/**
 * One lesson: what the skill is, then a practice question. Checking reveals
 * the person's pick and the best answer on the same frame, with why.
 */
import { Fragment } from "react";
import { Text, View } from "react-native";

import type { Lesson } from "./flow";
import type { OptionLook } from "./parts";
import { haptic } from "~/components/debate/kit";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { Card, Initials, Option, s } from "./parts";

type Framework = NonNullable<Lesson["frameworks"]>[number];

export function FrameworksList({
  frameworks,
}: {
  frameworks: readonly Framework[];
}) {
  const { t } = useAppTranslation();
  return (
    <View style={{ gap: 12 }}>
      <View style={s.list}>
        {frameworks.map((framework, i) => (
          <Fragment key={framework.id}>
            {i > 0 ? <View style={s.hairline} /> : null}
            <View
              style={[s.listRow, { flexDirection: "column", gap: 2 }]}
              accessible
            >
              <Text style={[s.body, { fontWeight: "600" }]}>
                {framework.name}
              </Text>
              <Text style={[s.body, { fontSize: 15 }]}>{framework.gloss}</Text>
              <Text style={s.small}>{framework.note}</Text>
            </View>
          </Fragment>
        ))}
      </View>
      <Text style={s.small}>{t("skillsCheck.lesson.frameworksFoot")}</Text>
    </View>
  );
}

export function LessonBody({
  lesson,
  pick,
  checked,
  onPick,
}: {
  lesson: Lesson;
  pick: string | null;
  checked: boolean;
  onPick: (optionId: string) => void;
}) {
  const { t } = useAppTranslation();
  const { practice } = lesson;
  const lookOf = (id: string): OptionLook => {
    if (!checked) return id === pick ? "selected" : "idle";
    if (id === practice.answerId) return "right";
    return id === pick ? "wrong" : "dimmed";
  };
  const noteOf = (id: string) => {
    if (!checked) return undefined;
    if (id === practice.answerId) {
      return id === pick
        ? `${t("skillsCheck.lesson.rightPick")} ${practice.why}`
        : practice.why;
    }
    return id === pick ? t("skillsCheck.lesson.yourPick") : undefined;
  };
  const labelOf = (id: string, text: string) => {
    if (!checked) return text;
    if (id === practice.answerId) {
      return `${text}. ${t(id === pick ? "skillsCheck.lesson.rightPick" : "skillsCheck.lesson.best")} ${practice.why}`;
    }
    return id === pick ? `${text}. ${t("skillsCheck.lesson.yourPick")}` : text;
  };
  return (
    <View style={{ gap: 16 }}>
      {lesson.teaching.map((line) => (
        <Text key={line} style={s.lead}>
          {line}
        </Text>
      ))}
      {lesson.frameworks ? (
        <FrameworksList frameworks={lesson.frameworks} />
      ) : null}
      <Card style={{ flexDirection: "row", gap: 12 }}>
        <Initials name={practice.post.author} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[s.body, { fontWeight: "600" }]}>
            {practice.post.author}
          </Text>
          <Text style={s.body}>{practice.post.text}</Text>
        </View>
      </Card>
      <View accessibilityRole="radiogroup">
        <Text
          style={[s.prompt, { fontSize: 17, marginBottom: 10 }]}
          accessibilityRole="header"
        >
          {practice.prompt}
        </Text>
        {practice.options.map((option) => (
          <Option
            key={option.id}
            text={option.text}
            look={lookOf(option.id)}
            note={noteOf(option.id)}
            accessibilityLabel={labelOf(option.id, option.text)}
            disabled={checked}
            onPress={() => {
              if (option.id === pick) return;
              haptic.tap();
              onPick(option.id);
            }}
          />
        ))}
      </View>
    </View>
  );
}
