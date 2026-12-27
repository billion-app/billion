/**
 * The menu under Home's "Billion": whose local news this is, and where to
 * change it.
 */
import type { Href } from "expo-router";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";

import type { StateJurisdiction } from "~/utils/jurisdiction";
import { Icon } from "~/components/ui/Icon";
import { PlaceFlag } from "~/components/viz/PlaceFlag";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { useContentJurisdiction } from "~/hooks/useContentJurisdiction";
import { useUserAddress } from "~/hooks/useUserAddress";
import { DigestPalette as P, sf } from "~/styles";
import { choiceA11y } from "~/utils/choice-a11y";
import {
  isStateJurisdiction,
  jurisdictionFromAddress,
  jurisdictionText,
  SUPPORTED_STATE_JURISDICTIONS,
} from "~/utils/jurisdiction";

/** The state Home's local news follows: the pick, else the address. */
export function useHomePlace(): StateJurisdiction {
  const { jurisdiction } = useContentJurisdiction();
  const { address } = useUserAddress();
  if (isStateJurisdiction(jurisdiction)) return jurisdiction;
  return jurisdictionFromAddress(address) ?? "ca";
}

export function PlaceMenu({
  visible,
  top,
  onClose,
}: {
  visible: boolean;
  top: number;
  onClose: () => void;
}) {
  const router = useRouter();
  const { t, language } = useAppTranslation();
  const { setJurisdiction } = useContentJurisdiction();
  const here = useHomePlace();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable
        style={s.scrim}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={t("account.closeMenu")}
      />
      <View style={[s.card, { top }]} accessibilityRole="menu">
        {SUPPORTED_STATE_JURISDICTIONS.map((place) => (
          <Pressable
            key={place}
            style={s.row}
            onPress={() => {
              setJurisdiction(place);
              onClose();
            }}
            {...choiceA11y("radio", place === here)}
            accessibilityLabel={jurisdictionText(place, language).name}
            testID={`home-place-${place}`}
          >
            <PlaceFlag place={place} width={34} />
            <Text style={s.name}>{jurisdictionText(place, language).name}</Text>
            {place === here ? (
              <Icon name="check" size={20} color={P.spark} />
            ) : null}
          </Pressable>
        ))}
        <Pressable
          style={[s.row, s.divided]}
          onPress={() => {
            onClose();
            router.push("/settings/location" as Href);
          }}
          accessibilityRole="menuitem"
          testID="home-place-address"
        >
          <View style={s.pin}>
            <Icon name="pin" size={20} color={P.inkOnNight} />
          </View>
          <Text style={s.name}>{t("location.change")}</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  scrim: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(0,0,0,0.6)",
  },
  card: {
    position: "absolute",
    left: 16,
    minWidth: 250,
    backgroundColor: P.card,
    borderRadius: 18,
    borderCurve: "continuous",
    paddingVertical: 6,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  divided: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(255,255,255,0.14)",
  },
  pin: { width: 34, alignItems: "center" },
  name: { ...sf.semibold, flex: 1, fontSize: 17, color: P.inkOnNight },
});
