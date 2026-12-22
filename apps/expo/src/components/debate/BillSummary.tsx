import { StyleSheet, View } from "react-native";
import { useQuery } from "@tanstack/react-query";

import type { LensData } from "~/components/ui";
import { D } from "~/components/debate/kit";
import { billionSummary } from "~/components/ui/billion-summary";
import { BillionSummaryPanel } from "~/components/ui/BillionSummaryPanel";
import { useLanguage } from "~/hooks/useLanguage";
import { queryClient, trpc } from "~/utils/api";
import { readyReaderTranslation } from "~/utils/translation-cache";

/**
 * Billion's summary pinned above a bill debate's arguments. It reads the same
 * record as the bill's reader, so arriving from the reader costs nothing. A
 * reader translation already fetched is used; English stands in otherwise.
 */
export function BillSummary({
  billId,
  initiallyOpen,
}: {
  billId: string;
  initiallyOpen: boolean;
}) {
  const { language, isReady } = useLanguage();
  const { data: content } = useQuery({
    ...trpc.content.getById.queryOptions({
      id: billId,
      language,
      supportsMassachusetts: true,
    }),
    enabled: isReady,
  });
  if (content?.type !== "bill") return null;
  const translation = readyReaderTranslation(
    language,
    content.translationSourceHash,
    content.translation,
    language === "en"
      ? null
      : queryClient.getQueryData(
          trpc.content.getTranslation.queryOptions({
            id: billId,
            language,
            sourceHash: content.translationSourceHash,
            supportsMassachusetts: true,
          }).queryKey,
        ),
  );
  const summary = billionSummary({
    lens: (translation?.lensData ?? content.lensData) as LensData | null,
    article: content.articleContent,
    translatedArticle: translation?.articleContent,
  });
  return summary ? (
    <View style={s.wrap}>
      <BillionSummaryPanel
        summary={summary}
        tone="debate"
        initiallyOpen={initiallyOpen}
      />
    </View>
  ) : null;
}

const s = StyleSheet.create({
  wrap: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.line,
  },
});
