/**
 * The way from a bill into its debate: one floating bar over the reader, so the
 * bill's own page stays as it was.
 */
import type { Href } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";

import { Glass } from "~/components/ui/Glass";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { sf } from "~/styles";
import { trpc } from "~/utils/api";
import { D, Face, Glyph } from "./parts";

/** Room the page leaves under its last line so the bar never covers it. */
export const DEBATE_DOOR_CLEARANCE = 96;

export function DebateDoor({ billId }: { billId: string }) {
  const { t } = useAppTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const map = useQuery(trpc.debate.map.queryOptions({ billId }));
  const claims = map.data?.claims.filter((claim) => claim.body) ?? [];
  const waiting = claims.filter(
    (claim) => claim.status === "unanswered",
  ).length;
  const writers = [
    ...new Map(
      claims
        .filter((claim) => !!claim.author || claim.byBillion)
        .map((claim) => [claim.author?.name ?? "", claim]),
    ).values(),
  ].slice(0, 3);
  const detail = !map.data
    ? null
    : !claims.length
      ? t("debate.doorEmpty")
      : [
          t("debate.claims", { count: claims.length }),
          waiting ? t("debate.waiting", { count: waiting }) : null,
        ]
          .filter(Boolean)
          .join(" · ");

  return (
    <View
      style={[s.wrap, { bottom: Math.max(insets.bottom, 12) }]}
      pointerEvents="box-none"
    >
      <Pressable
        onPress={() =>
          router.push({
            pathname: "/debate",
            params: { billId },
          } as unknown as Href)
        }
        accessibilityRole="button"
        accessibilityLabel={[t("debate.door"), detail]
          .filter(Boolean)
          .join(". ")}
        testID="article-debate"
        style={({ pressed }) => pressed && { opacity: 0.7 }}
      >
        <Glass panel style={s.bar}>
          {writers.length ? (
            <View style={s.faces}>
              {writers.map((claim, index) => (
                <View
                  key={claim.id}
                  style={[s.face, index > 0 && { marginLeft: -12 }]}
                >
                  <Face
                    name={claim.author?.name ?? null}
                    mascot={claim.author?.mascot}
                    billion={claim.byBillion}
                    size={30}
                  />
                </View>
              ))}
            </View>
          ) : (
            <View style={s.mark}>
              <Glyph name="map" size={22} />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={s.title} numberOfLines={1}>
              {t("debate.door")}
            </Text>
            {detail ? (
              <Text style={s.detail} numberOfLines={1}>
                {detail}
              </Text>
            ) : null}
          </View>
          <Glyph name="go" size={15} />
        </Glass>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { position: "absolute", left: 16, right: 16 },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 64,
    paddingLeft: 14,
    paddingRight: 18,
    borderRadius: 32,
  },
  faces: { flexDirection: "row" },
  face: { borderRadius: 17, borderWidth: 2, borderColor: "#111111" },
  mark: { width: 34, alignItems: "center" },
  title: { ...sf.semibold, fontSize: 16, color: D.text },
  detail: { ...sf.medium, fontSize: 13, color: D.text, marginTop: 1 },
});
