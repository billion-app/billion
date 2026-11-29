/**
 * What an address belongs to: the lawmakers for its districts, looked up once
 * the address is saved. Nothing is sent while someone is still typing, and the
 * lookup is the district lookup the privacy policy describes.
 */
import { ScrollView, StyleSheet, TouchableOpacity, View } from "react-native";
import { SymbolView } from "expo-symbols";
import { useQuery } from "@tanstack/react-query";

import { PortraitPrint } from "~/components/ballot/PortraitPrint";
import { Text } from "~/components/Themed";
import { Icon } from "~/components/ui/Icon";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { translateAppLabel } from "~/i18n/app-strings";
import { DigestPalette as P, sf } from "~/styles";
import { hasPlace } from "~/utils/address";
import { trpc } from "~/utils/api";

export function AddressDetails({ address }: { address: string }) {
  const { t, language } = useAppTranslation();
  // A street alone cannot be placed, so it is not sent.
  const complete = hasPlace(address);
  const query = useQuery({
    ...trpc.civic.getElectedOfficials.queryOptions({ address }),
    enabled: complete,
    staleTime: 60 * 60 * 1000,
    retry: false,
  });

  if (!complete) return <Text style={s.status}>{t("address.addPlace")}</Text>;
  if (query.isLoading)
    return (
      <Text style={s.status} accessibilityLiveRegion="polite">
        {t("address.lookingUp")}
      </Text>
    );
  if (query.isError)
    return (
      <View style={s.failed}>
        <SymbolView
          name="exclamationmark.triangle.fill"
          size={24}
          tintColor={P.quiet}
          fallback={<Icon name="alert" size={22} color={P.quiet} />}
        />
        <Text style={s.status} accessibilityRole="alert">
          {t("address.lookupFailed")}
        </Text>
        <TouchableOpacity
          style={s.retry}
          onPress={() => void query.refetch()}
          accessibilityRole="button"
        >
          <Text style={s.retryText}>{t("common.tryAgain")}</Text>
        </TouchableOpacity>
      </View>
    );
  if (!query.data) return null;

  return (
    <View style={s.wrap}>
      <Text style={s.heading} accessibilityRole="header">
        {t("address.lawmakers")}
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={s.strip}
        contentContainerStyle={s.row}
      >
        {query.data.officials.map((official) => {
          const office = translateAppLabel(language, official.office);
          const district = official.district
            ? t("address.district", { district: official.district })
            : undefined;
          return (
            <View
              key={official.id}
              style={s.person}
              accessible
              accessibilityLabel={[official.name, office, district]
                .filter(Boolean)
                .join(", ")}
            >
              <PortraitPrint
                name={official.name}
                photoUrl={official.image}
                style={s.portrait}
              />
              <Text style={s.name}>{official.name}</Text>
              <Text style={s.office}>{office}</Text>
              {district ? <Text style={s.office}>{district}</Text> : null}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { alignSelf: "stretch", gap: 12 },
  heading: {
    ...sf.heavy,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.5,
    textAlign: "center",
    color: P.inkOnNight,
  },
  // Runs to the screen's edges so the next person peeks in.
  strip: { marginHorizontal: -20 },
  row: { paddingHorizontal: 20, paddingTop: 6, gap: 16 },
  person: { width: 128, alignItems: "center", gap: 4 },
  portrait: { alignSelf: "stretch", marginBottom: 4 },
  name: {
    ...sf.bold,
    fontSize: 17,
    lineHeight: 22,
    textAlign: "center",
    color: P.inkOnNight,
  },
  office: {
    ...sf.regular,
    fontSize: 14,
    lineHeight: 19,
    textAlign: "center",
    color: P.quiet,
  },
  status: {
    ...sf.medium,
    fontSize: 16,
    lineHeight: 22,
    textAlign: "center",
    color: P.quiet,
  },
  failed: { alignItems: "center", gap: 8 },
  retry: { minHeight: 44, justifyContent: "center", paddingHorizontal: 12 },
  retryText: { ...sf.bold, fontSize: 17, color: P.spark },
});
