/**
 * One question of the sitting. Multiple choice marks only what the person
 * picked; nothing here knows which option is right. Written answers grow
 * with the text and carry an optional "Reasoning from" framework.
 */
import { Fragment, useRef } from "react";
import { Text, TextInput, View } from "react-native";

import type { Framework } from "@acme/validators";
import { MAX_POST_CHARS } from "@acme/validators";

import type { Draft, Question } from "./flow";
import { D, haptic, PressScale } from "~/components/debate/kit";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { lengthGuide, stepsOf } from "./flow";
import { Card, Kicker, Option, s } from "./parts";

function Context({ context }: { context: string }) {
  const { t } = useAppTranslation();
  const steps = stepsOf(context);
  if (!steps) {
    return (
      <Card>
        <Text style={s.body}>{context}</Text>
      </Card>
    );
  }
  return (
    <View style={s.list}>
      {steps.map((step, i) => {
        const missing = step.text === "?" || step.text === "？";
        return (
          <Fragment key={`${step.label}-${i}`}>
            {i > 0 ? <View style={s.hairline} /> : null}
            <View
              style={s.listRow}
              accessible
              accessibilityLabel={`${step.label}. ${missing ? t("skillsCheck.question.missingStep") : step.text}`}
            >
              <Text style={[s.muted, { minWidth: 28, fontWeight: "600" }]}>
                {step.label}
              </Text>
              <Text
                style={[s.body, { flex: 1 }, missing && { color: D.muted }]}
              >
                {step.text}
              </Text>
            </View>
          </Fragment>
        );
      })}
    </View>
  );
}

export function QuestionBody({
  question,
  draft,
  skillTitle,
  locked,
  onPick,
  onWrite,
  onFrame,
  onRefresher,
  onGrow,
}: {
  question: Question;
  draft: Draft | undefined;
  skillTitle: string;
  locked: boolean;
  onPick: (choiceId: string) => void;
  onWrite: (text: string) => void;
  onFrame: (framework: Framework | undefined) => void;
  onRefresher: () => void;
  /** The answer grew while typing at its end: keep the caret in view. */
  onGrow: () => void;
}) {
  const { t, formatNumber } = useAppTranslation();
  const written = question.type === "written";
  const text = draft?.text ?? "";
  const guide = lengthGuide(text.length, MAX_POST_CHARS);
  const caretAtEnd = useRef(true);
  const height = useRef(0);
  return (
    <View style={{ gap: 14 }}>
      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Kicker style={{ flex: 1 }}>
            {written
              ? `${skillTitle} · ${t("skillsCheck.question.ownWords")}`
              : skillTitle}
          </Kicker>
          {question.frameworks ? (
            <PressScale
              onPress={onRefresher}
              hitSlop={10}
              accessibilityRole="link"
              accessibilityLabel={t("skillsCheck.question.refresher")}
              accessibilityHint={t("skillsCheck.question.refresherHint")}
            >
              <Text style={[s.small, { color: D.text }]}>
                {`${t("skillsCheck.question.refresher")} ›`}
              </Text>
            </PressScale>
          ) : null}
        </View>
        {question.context && written ? (
          <Context context={question.context} />
        ) : null}
        <Text style={s.prompt} accessibilityRole="header">
          {question.prompt}
        </Text>
      </View>
      {question.context && !written ? (
        <Context context={question.context} />
      ) : null}

      {question.options ? (
        <View accessibilityRole="radiogroup">
          {question.options.map((option) => (
            <Option
              key={option.id}
              text={option.text}
              look={draft?.choiceId === option.id ? "selected" : "idle"}
              disabled={locked}
              onPress={() => {
                if (draft?.choiceId === option.id) return;
                haptic.tap();
                onPick(option.id);
              }}
            />
          ))}
        </View>
      ) : null}

      {written ? (
        <View style={{ gap: 8 }}>
          <TextInput
            value={text}
            onChangeText={onWrite}
            onSelectionChange={(event) => {
              caretAtEnd.current =
                event.nativeEvent.selection.end >= text.length;
            }}
            onContentSizeChange={(event) => {
              const next = event.nativeEvent.contentSize.height;
              if (next > height.current && caretAtEnd.current) onGrow();
              height.current = next;
            }}
            editable={!locked}
            multiline
            scrollEnabled={false}
            maxLength={MAX_POST_CHARS}
            placeholder={t("skillsCheck.question.placeholder")}
            placeholderTextColor={D.faint}
            accessibilityLabel={question.prompt}
            accessibilityHint={t("skillsCheck.question.graded")}
            selectionColor={D.accent}
            textAlignVertical="top"
            style={{
              minHeight: 150,
              borderWidth: 1.5,
              borderColor: "#48484A",
              borderRadius: 14,
              padding: 14,
              paddingTop: 14,
              color: D.text,
              fontSize: 16,
              lineHeight: 22,
            }}
          />
          {guide !== "none" ? (
            <Text
              style={[s.small, guide === "long" && { color: D.owed }]}
              accessibilityLiveRegion="polite"
            >
              {t(
                guide === "long"
                  ? "skillsCheck.question.long"
                  : "skillsCheck.question.count",
                {
                  count: formatNumber(text.length),
                  max: formatNumber(MAX_POST_CHARS),
                },
              )}
            </Text>
          ) : null}
          {question.frameworks ? (
            <FrameworkChips
              frameworks={question.frameworks}
              chosen={draft?.framework}
              locked={locked}
              onChoose={onFrame}
            />
          ) : null}
          <Text style={s.secondary}>{t("skillsCheck.question.graded")}</Text>
        </View>
      ) : null}
    </View>
  );
}

function FrameworkChips({
  frameworks,
  chosen,
  locked,
  onChoose,
}: {
  frameworks: NonNullable<Question["frameworks"]>;
  chosen: Framework | undefined;
  locked: boolean;
  onChoose: (framework: Framework | undefined) => void;
}) {
  const { t } = useAppTranslation();
  return (
    <View style={{ gap: 8, marginTop: 4 }}>
      <Text style={s.small}>{t("skillsCheck.question.reasoningFrom")}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {frameworks.map((framework) => {
          const on = chosen === framework.id;
          return (
            <PressScale
              key={framework.id}
              disabled={locked}
              onPress={() => {
                haptic.tap();
                onChoose(on ? undefined : framework.id);
              }}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on, disabled: locked }}
              accessibilityLabel={framework.name}
              style={{
                borderRadius: 999,
                borderWidth: 1,
                borderColor: on ? D.text : "#48484A",
                backgroundColor: on ? D.text : "transparent",
                paddingHorizontal: 14,
                paddingVertical: 8,
                minHeight: 36,
                justifyContent: "center",
              }}
            >
              <Text
                style={{
                  color: on ? D.onAccent : D.text,
                  fontSize: 15,
                  fontWeight: on ? "600" : "400",
                }}
              >
                {framework.name}
              </Text>
            </PressScale>
          );
        })}
      </View>
    </View>
  );
}
