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

/** The two kinds of ballot question as two cards, then how they mix. */
export function KindsCards({ kinds }: { kinds: NonNullable<Lesson["kinds"]> }) {
  const { t } = useAppTranslation();
  return (
    <View style={{ gap: 12 }}>
      {kinds.cards.map((card) => (
        <Card key={card.name} style={{ gap: 6, paddingVertical: 14 }}>
          <Text style={[s.body, { fontWeight: "600", fontSize: 17 }]}>
            {card.name}
          </Text>
          <Text style={s.body}>{card.test}</Text>
          <Text style={s.small}>
            {t("skillsCheck.lesson.example", { text: card.example })}
          </Text>
        </Card>
      ))}
      <Text style={[s.lead, { marginTop: 4 }]}>{kinds.foot}</Text>
    </View>
  );
}

/** A lesson's teaching with its list, before the practice question. */
export function LessonReading({ lesson }: { lesson: Lesson }) {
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
      {lesson.kinds ? <KindsCards kinds={lesson.kinds} /> : null}
    </View>
  );
}

export function LessonBody({
  lesson,
  pick,
  checked,
  onPick,
  onQuestionLayout,
  practiceOnly = false,
}: {
  lesson: Lesson;
  /** The teaching was on the screen before; show only the practice. */
  practiceOnly?: boolean;
  pick: string | null;
  checked: boolean;
  onPick: (optionId: string) => void;
  /** Where the practice question starts, so the screen can scroll to it. */
  onQuestionLayout?: (y: number) => void;
}) {
  const { t } = useAppTranslation();
  const { practice } = lesson;
  const lookOf = (id: string): OptionLook => {
    if (!checked) return id === pick ? "selected" : "idle";
    if (id === practice.answerId) return "right";
    return id === pick ? "wrong" : "dimmed";
  };
  const noteOf = (option: Lesson["practice"]["options"][number]) => {
    if (!checked) return undefined;
    if (option.id === practice.answerId) {
      return option.id === pick
        ? `${t("skillsCheck.lesson.rightPick")} ${option.why}`
        : option.why;
    }
    return option.id === pick
      ? `${t("skillsCheck.lesson.yourPick")} ${option.why}`
      : undefined;
  };
  const labelOf = (option: Lesson["practice"]["options"][number]) => {
    const note = noteOf(option);
    if (!note) return option.text;
    return option.id === practice.answerId && option.id !== pick
      ? `${option.text}. ${t("skillsCheck.lesson.best")} ${note}`
      : `${option.text}. ${note}`;
  };
  return (
    <View style={{ gap: 16 }}>
      {practiceOnly
        ? null
        : lesson.teaching.map((line) => (
            <Text key={line} style={s.lead}>
              {line}
            </Text>
          ))}
      <Card style={{ flexDirection: "row", gap: 12 }}>
        <Initials name={practice.post.author} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[s.body, { fontWeight: "600" }]}>
            {practice.post.author}
          </Text>
          <Text style={s.body}>{practice.post.text}</Text>
        </View>
      </Card>
      <View
        accessibilityRole="radiogroup"
        onLayout={(event) => onQuestionLayout?.(event.nativeEvent.layout.y)}
      >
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
            note={noteOf(option)}
            accessibilityLabel={labelOf(option)}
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
