/**
 * One local decision as a story row, in the same frame as Browse and Saved
 * rows. The headline is the city's own English title; the AI brief never
 * stands in for it.
 */
import { StyleSheet, Text } from "react-native";

import type { DecisionRow } from "~/utils/local-government";
import { PaperPrint, StoryRow } from "~/components/viz/RowParts";
import { SubjectArt } from "~/components/viz/SubjectArt";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { useSavedContent } from "~/hooks/useSavedContent";
import { DigestPalette, sf } from "~/styles";
import { headingTitle } from "~/utils/card-words";
import { followAccessibilityLabel } from "~/utils/follow-copy";
import { rowFace } from "~/utils/local-government";
import { LifecycleMark } from "./LifecycleMark";

export function DecisionCard({
  decision,
  onPress,
}: {
  decision: DecisionRow;
  onPress: () => void;
}) {
  const { t, language } = useAppTranslation();
  const { isSaved, toggleSave } = useSavedContent();
  const saved = isSaved(decision.id);
  const face = rowFace(decision, language);

  return (
    <StoryRow
      testID="decision-card"
      onPress={onPress}
      accessibilityLabel={face.accessibilityLabel}
      accessibilityHint={t("Opens the full decision")}
      picture={
        <PaperPrint seed={decision.id}>
          <SubjectArt
            subject={face.subject}
            seed={decision.id}
            style={s.drawing}
          />
        </PaperPrint>
      }
      kicker={face.topic ?? undefined}
      title={headingTitle(decision.title)}
      titleLanguage="en"
      below={
        language !== "en" ? (
          <Text style={s.source}>{t("localDetail.original")}</Text>
        ) : null
      }
      standing={
        <>
          <LifecycleMark mark={face.mark} seed={decision.id} />
          <Text style={s.where} numberOfLines={2} maxFontSizeMultiplier={1.4}>
            {face.where}
          </Text>
        </>
      }
      save={{
        saved,
        onToggle: () => {
          toggleSave({
            id: decision.id,
            type: "local_decision",
            title: decision.title,
          });
        },
        label: followAccessibilityLabel(
          "local_decision",
          saved,
          decision.title,
          language,
        ),
      }}
    />
  );
}

const s = StyleSheet.create({
  drawing: { flex: 1 },
  source: {
    ...sf.regular,
    fontSize: 13,
    lineHeight: 18,
    color: DigestPalette.quiet,
  },
  where: {
    ...sf.medium,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 3,
    color: DigestPalette.quiet,
  },
});
