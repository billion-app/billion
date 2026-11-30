import { StyleSheet } from "react-native";

import type { RouterOutputs } from "~/utils/api";
import { Text } from "~/components/Themed";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestPalette as P, sf } from "~/styles";
import { candidatePhoto } from "~/utils/candidate-photos";

type Candidate = NonNullable<
  RouterOutputs["civic"]["getCaliforniaGuide"]
>["candidates"][number];

/** Everyone whose photo appears above, with the licence holder named. */
export function PhotoCredits({ candidates }: { candidates: Candidate[] }) {
  const { t } = useAppTranslation();
  const lent = candidates.flatMap((candidate) => {
    const photo = candidate.photoUrl ? undefined : candidatePhoto(candidate);
    return photo ? [`${candidate.name}: ${photo.credit}`] : [];
  });
  return (
    <Text style={s.credits}>
      {t("Photos: California voter guide. {others}", {
        others: lent.join(" · "),
      })}
    </Text>
  );
}

const s = StyleSheet.create({
  credits: { ...sf.regular, fontSize: 13, lineHeight: 18, color: P.quiet },
});
