/** Adding a quote or a link to the writer's own claim that had none. */
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useMutation } from "@tanstack/react-query";

import type { DebateClaim, DebateMap } from "~/hooks/useDebate";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { debateErrorKey, refreshDebate } from "~/hooks/useDebate";
import { sf } from "~/styles";
import { trpc } from "~/utils/api";
import { D, Sheet, TextButton } from "./parts";
import { citationInput, emptyCitation, QuoteFields } from "./QuoteFields";

export function ProofSheet({
  map,
  claim,
  onClose,
}: {
  map: DebateMap;
  claim: DebateClaim;
  onClose: () => void;
}) {
  const { t } = useAppTranslation();
  const [citation, setCitation] = useState(emptyCitation(map.bill.hasText));
  const save = useMutation(
    trpc.debate.addProof.mutationOptions({
      onSuccess: () => {
        void refreshDebate();
        onClose();
      },
    }),
  );
  const input = citationInput(citation, map.bill.hasText);

  return (
    <Sheet
      title={t("debate.reply.addProof")}
      onClose={onClose}
      action={
        <TextButton
          label={t("debate.save")}
          disabled={(!input.quote && !input.sourceUrl) || save.isPending}
          onPress={() =>
            save.mutate({ claimId: claim.id, billId: map.bill.id, ...input })
          }
          testID="debate-proof-save"
        />
      }
    >
      <View style={s.page}>
        <Text style={s.claim}>{claim.body}</Text>
        <QuoteFields
          billId={map.bill.id}
          hasText={map.bill.hasText}
          value={citation}
          onChange={setCitation}
        />
        <Text style={s.note}>{t("debate.proof.note")}</Text>
        {save.error ? (
          <Text style={s.error} accessibilityRole="alert">
            {t(debateErrorKey(save.error))}
          </Text>
        ) : null}
      </View>
    </Sheet>
  );
}

const s = StyleSheet.create({
  page: { paddingHorizontal: D.page, paddingTop: 16 },
  claim: { ...sf.medium, fontSize: 17, lineHeight: 23, color: D.text },
  note: { ...sf.medium, fontSize: 13, color: D.soft, paddingTop: 20 },
  error: { ...sf.semibold, fontSize: 15, color: D.error, paddingTop: 16 },
});
