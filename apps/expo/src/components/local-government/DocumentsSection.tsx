/**
 * Official documents, public-comment privacy note, and participation
 * guidance. Public-comment letters are link-only by policy: we show the
 * official link and a count — never names, attachment contents, or summaries.
 */
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

import type { DecisionDetail } from "~/utils/local-government";
import { ExternalLink } from "~/components/ExternalLink";
import { Icon } from "~/components/ui/Icon";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestHair, DigestPalette as P, sf } from "~/styles";
import { documentCategoryLabel } from "~/utils/local-government";

type Document = DecisionDetail["documents"][number];

export function DocumentsSection({
  documents,
  publicComments,
}: {
  documents: readonly Document[];
  publicComments: DecisionDetail["publicComments"];
}) {
  const { t: tx, language } = useAppTranslation();

  return (
    <View style={s.wrap}>
      {documents.length > 0 ? (
        <>
          <Text style={s.heading} accessibilityRole="header">
            {tx("Official documents")}
          </Text>
          <View style={s.docCard}>
            {documents.map((doc, index) => (
              <ExternalLink key={doc.id} href={doc.url} asChild>
                <TouchableOpacity
                  accessibilityRole="link"
                  style={[s.docRow, index > 0 && s.docDivider]}
                >
                  <Icon name="doc" size={15} color={P.quiet} />
                  <View style={s.docText}>
                    <Text style={s.docCategory} numberOfLines={1}>
                      {documentCategoryLabel(doc.category, language)}
                      {doc.pageCount
                        ? tx("documents.pageCount", { count: doc.pageCount })
                        : ""}
                    </Text>
                    {doc.description ? (
                      <Text style={s.docDesc} numberOfLines={2}>
                        {doc.description}
                      </Text>
                    ) : null}
                  </View>
                  <Icon name="external" size={14} color={P.quiet} />
                </TouchableOpacity>
              </ExternalLink>
            ))}
          </View>
        </>
      ) : null}

      {publicComments.documentCount > 0 ? (
        <View style={s.privacyNote}>
          <Icon name="lock" size={14} color={P.quiet} />
          <View style={s.privacyText}>
            <Text style={s.privacyTitle}>
              {tx("documents.publicComments", {
                count: publicComments.documentCount,
              })}
            </Text>
            <Text style={s.privacyBody}>
              {tx(
                "Billion links to these letters without displaying commenter names or personal details.",
              )}
            </Text>
            {publicComments.officialLinks[0] ? (
              <ExternalLink href={publicComments.officialLinks[0].url}>
                <Text style={s.link}>{tx("View in the official record")}</Text>
              </ExternalLink>
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}

export function ParticipationCard({
  participation,
}: {
  participation: DecisionDetail["participation"];
}) {
  const { t: tx } = useAppTranslation();

  return (
    <View style={s.participation}>
      <View style={s.participationHead}>
        <Icon name="mic" size={18} color={P.spark} />
        <Text style={s.heading} accessibilityRole="header">
          {tx("How to participate")}
        </Text>
      </View>
      <Text style={s.participationBody}>
        {tx(
          "General guidance for this city — not instructions for this specific item.",
        )}
      </Text>
      {participation.note ? (
        <Text style={s.participationNote}>
          {tx("localDetail.participationGuidance")}
        </Text>
      ) : null}
      {participation.instructionsUrl ? (
        <ExternalLink href={participation.instructionsUrl} asChild>
          <TouchableOpacity
            style={s.participationButton}
            accessibilityRole="link"
          >
            <Text style={s.participationButtonText}>
              {tx("Check the current agenda for how to comment")}
            </Text>
            <Icon name="external" size={13} color={P.spark} />
          </TouchableOpacity>
        </ExternalLink>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 12 },
  heading: {
    ...sf.heavy,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.4,
    color: P.inkOnNight,
  },
  docCard: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: DigestHair.cardBorder,
    backgroundColor: P.card,
    overflow: "hidden",
  },
  docRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  docDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: DigestHair.cardBorder,
  },
  docText: { flex: 1, minWidth: 0 },
  docCategory: { ...sf.medium, fontSize: 14, color: P.inkOnNight },
  docDesc: { ...sf.regular, fontSize: 12.5, marginTop: 1, color: P.quiet },
  privacyNote: {
    flexDirection: "row",
    gap: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: DigestHair.cardBorder,
    borderRadius: 12,
    padding: 14,
  },
  privacyText: { flex: 1 },
  privacyTitle: { ...sf.semibold, fontSize: 13.5, color: P.inkOnNight },
  privacyBody: {
    ...sf.regular,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
    color: P.quiet,
  },
  link: { ...sf.semibold, fontSize: 13.5, marginTop: 6, color: P.spark },
  participation: { gap: 8, marginTop: 12 },
  participationHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  participationBody: {
    ...sf.medium,
    fontSize: 14,
    lineHeight: 20,
    color: P.inkOnNight,
  },
  participationNote: {
    ...sf.regular,
    fontSize: 13,
    lineHeight: 18,
    color: P.quiet,
  },
  participationButton: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 7,
    minHeight: 44,
    paddingHorizontal: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: DigestHair.coverBorder,
    borderRadius: 999,
    marginTop: 4,
  },
  participationButtonText: { ...sf.semibold, fontSize: 13.5, color: P.spark },
});
