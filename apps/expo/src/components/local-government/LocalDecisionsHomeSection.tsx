import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import { Icon } from "~/components/ui/Icon";
import { InkRule } from "~/components/viz/Ink";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { useLocalJurisdictions } from "~/hooks/useLocalJurisdictions";
import { useSavedContent } from "~/hooks/useSavedContent";
import { DigestSpace, DigestPalette as P, sf } from "~/styles";
import { trpc } from "~/utils/api";
import { PUBLIC_CONTENT_STALE_TIME } from "~/utils/card-translation";
import {
  detectJurisdictionKey,
  localJurisdictionText,
  selectHomeDecisions,
} from "~/utils/local-government";
import { DecisionCard } from "./DecisionCard";
import { DecisionListSkeleton } from "./DecisionSkeletons";

export function LocalDecisionsHomeSection({
  address,
}: {
  address: string | null | undefined;
}) {
  const { t, language } = useAppTranslation();
  const router = useRouter();
  const active = useLocalJurisdictions();
  const detected = detectJurisdictionKey(address);
  const jurisdiction = detected && active.includes(detected) ? detected : null;
  const { savedIds } = useSavedContent();
  const query = useQuery({
    ...trpc.legistar.listDecisions.queryOptions({
      jurisdiction: jurisdiction ?? "sanjose",
      timeline: "upcoming",
      limit: 12,
    }),
    enabled: jurisdiction !== null,
    staleTime: PUBLIC_CONTENT_STALE_TIME,
  });
  if (!jurisdiction) return null;
  const city = localJurisdictionText(jurisdiction, language).name;
  const rows = selectHomeDecisions(query.data ?? [], new Set(savedIds));
  const empty = query.isSuccess && rows.length === 0;
  return (
    <View style={s.section}>
      <InkRule seed={`local-home-${jurisdiction}`} />
      <View style={s.head}>
        <Text style={s.kicker}>{t("local.home.kicker", { city })}</Text>
        <Text style={s.title} accessibilityRole="header">
          {t("What {value1} is deciding", { value1: city })}
        </Text>
        <Text style={s.note}>{t("local.home.source")}</Text>
        {language !== "en" && (
          <Text style={s.note}>{t("local.sourceEnglish")}</Text>
        )}
      </View>
      <View style={s.body}>
        {query.isLoading ? (
          <DecisionListSkeleton count={2} />
        ) : query.isError && !query.data ? (
          <View>
            <Text style={s.note}>{t("local.home.error")}</Text>
            <TouchableOpacity
              style={s.action}
              accessibilityRole="button"
              onPress={() => void query.refetch()}
            >
              <Text style={s.link}>{t("common.tryAgain")}</Text>
            </TouchableOpacity>
          </View>
        ) : empty ? (
          <Text style={s.note}>{t("local.home.empty", { city })}</Text>
        ) : (
          rows.map((decision, index) => (
            <View key={decision.id}>
              {index > 0 ? <InkRule seed={decision.id} flush /> : null}
              <DecisionCard
                decision={decision}
                onPress={() =>
                  router.push({
                    pathname: "/local-decision-detail",
                    params: { id: decision.id },
                  })
                }
              />
            </View>
          ))
        )}
        <TouchableOpacity
          style={s.action}
          accessibilityRole="button"
          onPress={() =>
            router.push({
              pathname: "/local-decisions",
              params: { jurisdiction, timeline: empty ? "recent" : "upcoming" },
            })
          }
        >
          <Text style={s.link}>
            {empty ? t("local.home.recent") : t("local.home.seeAll", { city })}
          </Text>
          <Icon name="chevR" size={14} color={P.spark} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  section: { marginTop: 26, marginBottom: 12 },
  head: {
    marginHorizontal: DigestSpace.screenPadX,
    marginTop: 20,
    gap: 4,
  },
  kicker: { ...sf.bold, fontSize: 13, color: P.spark },
  title: {
    ...sf.heavy,
    fontSize: 26,
    letterSpacing: -0.6,
    color: P.inkOnNight,
  },
  note: {
    ...sf.regular,
    fontSize: 15,
    lineHeight: 21,
    color: P.quiet,
  },
  body: { marginHorizontal: DigestSpace.screenPadX },
  action: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
  },
  link: { ...sf.semibold, fontSize: 16, color: P.spark },
});
