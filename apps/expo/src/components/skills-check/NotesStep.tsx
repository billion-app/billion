/**
 * Private notes on a written answer: "Holds together", "Clear" and "Short",
 * each ✓ or !, then how the person reasoned and any extra credit. Only
 * "Holds together" counts toward passing.
 */
import { Fragment, useEffect } from "react";
import { AccessibilityInfo, Text, View } from "react-native";
import Animated from "react-native-reanimated";

import type { Notes, Question } from "./flow";
import type { AppStringKey } from "~/i18n/app-strings";
import { D, DebateSymbol, enterRow, SYMBOL } from "~/components/debate/kit";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { Card, Kicker, s } from "./parts";

/** Each row's name when it passes, and when it doesn't yet. */
const ROWS = [
  [
    "holdsTogether",
    "skillsCheck.notes.holdsTogether",
    "skillsCheck.notes.holdsTogetherNot",
  ],
  ["clear", "skillsCheck.notes.clear", "skillsCheck.notes.clearNot"],
  ["short", "skillsCheck.notes.short", "skillsCheck.notes.shortNot"],
] as const satisfies readonly (readonly [
  "holdsTogether" | "clear" | "short",
  AppStringKey,
  AppStringKey,
])[];

function Mark({ ok }: { ok: boolean }) {
  return (
    <View
      style={{
        width: 22,
        height: 22,
        borderRadius: 11,
        marginTop: 1,
        backgroundColor: ok ? D.text : "#48484A",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {ok ? (
        <DebateSymbol
          name={SYMBOL.check}
          color={D.onAccent}
          size={11}
          weight="bold"
        />
      ) : (
        <Text
          style={{ color: D.text, fontSize: 14, fontWeight: "700" }}
          maxFontSizeMultiplier={1.2}
          accessibilityElementsHidden
        >
          !
        </Text>
      )}
    </View>
  );
}

export function NotesBody({
  notes,
  question,
  answer,
}: {
  notes: Notes;
  question: Question;
  answer: string;
}) {
  const { t } = useAppTranslation();
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(t("skillsCheck.notes.announce"));
  }, [t]);
  const holds = notes.holdsTogether.ok;
  const framework = notes.reasonedFrom
    ? question.frameworks?.find((f) => f.id === notes.reasonedFrom?.framework)
    : undefined;
  return (
    <View style={{ gap: 14 }}>
      {!holds ? (
        <Card style={{ gap: 4 }}>
          <Kicker>{t("skillsCheck.notes.yourAnswer")}</Kicker>
          <Text style={s.body}>{answer}</Text>
        </Card>
      ) : null}
      <View style={s.list}>
        {ROWS.map(([field, okKey, notKey], i) => {
          const { ok, note } = notes[field];
          const name = t(ok ? okKey : notKey);
          const counts = field === "holdsTogether";
          const detail =
            counts && ok ? `${t("skillsCheck.notes.counts")} ${note}` : note;
          return (
            <Fragment key={field}>
              {i > 0 ? <View style={s.hairline} /> : null}
              <Animated.View
                entering={enterRow}
                style={s.listRow}
                accessible
                accessibilityLabel={t(
                  ok ? "skillsCheck.notes.yes" : "skillsCheck.notes.notYet",
                  { name, note: detail },
                )}
              >
                <Mark ok={ok} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={s.body}>{name}</Text>
                  <Text
                    style={[
                      s.small,
                      { color: "#AEAEB2", fontSize: 14, lineHeight: 19 },
                    ]}
                  >
                    {detail}
                  </Text>
                </View>
              </Animated.View>
            </Fragment>
          );
        })}
      </View>
      {!holds ? (
        <Text style={s.small}>{t("skillsCheck.notes.stepHint")}</Text>
      ) : null}
      {notes.reasonedFrom ? (
        <View style={{ gap: 6 }}>
          <Kicker>{t("skillsCheck.notes.reasoned")}</Kicker>
          <Card style={{ gap: 4 }}>
            {framework ? (
              <Text style={[s.body, { fontWeight: "600" }]}>
                {framework.name}
              </Text>
            ) : null}
            <Text style={s.body}>{notes.reasonedFrom.note}</Text>
          </Card>
        </View>
      ) : null}
      {notes.extraCredit ? (
        <View style={{ gap: 6 }}>
          <Kicker>{t("skillsCheck.notes.extra")}</Kicker>
          <Card>
            <Text style={s.body}>{notes.extraCredit}</Text>
          </Card>
        </View>
      ) : null}
      <Text style={s.small}>{t("skillsCheck.notes.private")}</Text>
    </View>
  );
}
