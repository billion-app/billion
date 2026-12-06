/**
 * ContentCard — Browse / Saved result row: a picture laid down by hand, what
 * the record does in plain words, and how far it has come. One of each, in the
 * same places on every row. The official title is on the record's own page, and
 * joins the row only when another row says the same words.
 */
import { useState } from "react";
import { StyleSheet, Text } from "react-native";
import { Image } from "expo-image";

import type { ContentTypeKey } from "~/styles";
import { progressWords } from "~/components/digest/BillProgressRail";
import { CasePlate } from "~/components/viz/CaseFaceOff";
import { PaperPrint, RoadToLaw, StoryRow } from "~/components/viz/RowParts";
import { SubjectArt } from "~/components/viz/SubjectArt";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { useRelativeActivity } from "~/hooks/useRelativeActivity";
import { DigestPalette, sf } from "~/styles";
import { cardWords } from "~/utils/card-words";
import { contentImageSource } from "~/utils/editorial-visuals";
import { followAccessibilityLabel } from "~/utils/follow-copy";
import { governmentContentLabel } from "~/utils/government-content";
import { JURISDICTIONS, jurisdictionText } from "~/utils/jurisdiction";
import { lawJourney } from "~/utils/law-journey";
import { subjectFor } from "~/utils/subject-art";

export interface ContentCardItem {
  id: string;
  type: ContentTypeKey;
  governmentContentType?: string;
  tag?: string;
  title: string;
  /** A short generated headline, preferred over the gist as the lead line. */
  headline?: string;
  gist?: string;
  status?: string;
  activityAt?: Date;
  updated?: string;
  meta?: string;
  jurisdictionCode?: string;
  statusTone?: "accent" | "warning";
  /** A bill's unlocalized status, for the path-to-law bar. */
  progress?: { status: string; jurisdiction?: string | null };
  thumbnailUrl?: string;
  imageUri?: string;
  /** The ready-made drawing the record's brief chose. */
  visual?: string;
}

export function ContentCard({
  item,
  onPress,
  onSave,
  saved,
  here,
  typeNamed,
  twin,
}: {
  item: ContentCardItem;
  onPress?: () => void;
  onSave?: () => void;
  saved?: boolean;
  /** The place the screen already names, so rows from it don't repeat it. */
  here?: string;
  /** The screen already says what kind of record every row is. */
  typeNamed?: boolean;
  /** Another row says the same words, so the official title is shown too. */
  twin?: boolean;
}) {
  const { language, t } = useAppTranslation();
  const typeLabel =
    item.type === "exec"
      ? governmentContentLabel(item.governmentContentType, language)
      : t(`contentType.${item.type}`);
  const imageUri = item.imageUri ?? item.thumbnailUrl;
  const imageSource = contentImageSource(imageUri);
  const [imageFailed, setImageFailed] = useState(false);
  const relativeActivity = useRelativeActivity(item.activityAt);
  // Other records are named by the label above their words, and a bill with a
  // road to law says where it stands beside it.
  const status =
    item.type === "bill" && !item.progress
      ? [item.status, relativeActivity].filter(Boolean).join(" · ")
      : undefined;
  const journey = item.progress
    ? lawJourney(item.progress.status, item.progress.jurisdiction)
    : undefined;
  const standing = item.progress
    ? progressWords(item.progress.status, item.progress.jurisdiction, t)
    : undefined;
  const words = cardWords({
    title: item.title,
    headline: item.headline,
    description: item.gist,
    enacted: journey?.outcome === "enacted",
  });
  const subject = subjectFor({
    visual: item.visual,
    title: item.title,
    description: item.gist,
    type: item.type,
  });
  const where = item.progress?.jurisdiction;
  const place = where && where in JURISDICTIONS ? where : "federal";
  // A bill from the place on screen needs no label above its words.
  const kicker = item.progress
    ? place === here
      ? undefined
      : jurisdictionText(place as keyof typeof JURISDICTIONS, language).name
    : [typeNamed ? undefined : typeLabel, item.tag].filter(Boolean).join(" · ");
  const showImage = !!imageSource && !imageFailed;
  return (
    <StoryRow
      testID="content-card"
      onPress={onPress}
      accessibilityLabel={[
        item.tag ? `${typeLabel} ${item.tag}` : typeLabel,
        words.headline,
        words.official,
        item.progress ? kicker : undefined,
        standing ?? status,
      ]
        .filter(Boolean)
        .join(". ")}
      picture={
        showImage || subject ? (
          <PaperPrint
            seed={item.id}
            testID={showImage ? "content-card-thumbnail" : undefined}
          >
            {showImage ? (
              <Image
                source={imageSource}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                transition={200}
                onError={() => setImageFailed(true)}
              />
            ) : subject ? (
              <SubjectArt subject={subject} seed={item.id} style={s.drawing} />
            ) : null}
          </PaperPrint>
        ) : item.type === "court" ? (
          <CasePlate title={item.title} style={s.parties} />
        ) : null
      }
      kicker={kicker}
      title={words.headline}
      below={
        twin && words.official ? (
          // Two versions of one bill can share a name too; the number differs.
          <Text
            style={s.official}
            numberOfLines={2}
            testID="content-card-description"
          >
            {[item.tag, words.official].filter(Boolean).join(" · ")}
          </Text>
        ) : null
      }
      standing={
        item.progress ? (
          <RoadToLaw
            status={item.progress.status}
            jurisdiction={item.progress.jurisdiction}
            seed={item.id}
            when={relativeActivity ?? undefined}
          />
        ) : status ? (
          <Text style={s.status} maxFontSizeMultiplier={1.4}>
            {status}
          </Text>
        ) : null
      }
      save={
        onSave
          ? {
              saved: !!saved,
              onToggle: onSave,
              label: followAccessibilityLabel(
                item.type,
                !!saved,
                item.title,
                language,
              ),
            }
          : undefined
      }
    />
  );
}

const s = StyleSheet.create({
  drawing: { flex: 1 },
  parties: {
    alignSelf: "flex-start",
    width: 90,
    height: 100,
  },
  official: {
    ...sf.regular,
    fontSize: 14,
    lineHeight: 19,
    color: DigestPalette.quiet,
  },
  status: {
    ...sf.medium,
    fontSize: 13,
    lineHeight: 18,
    color: DigestPalette.quiet,
  },
});
