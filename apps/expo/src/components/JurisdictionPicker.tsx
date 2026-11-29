/**
 * The one place picker, opened from the Feed, Browse and Elections headers.
 * The reader's address sits on top, then each place's flag, large enough to
 * choose at a glance. Everything else is marked with an Apple symbol.
 */
import type { SymbolViewProps } from "expo-symbols";
import { useState } from "react";
import {
  Modal,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SymbolView } from "expo-symbols";

import type { ContentJurisdiction } from "~/utils/jurisdiction";
import type { LocalJurisdictionKey } from "~/utils/local-government";
import { AddressAutocomplete } from "~/components/AddressAutocomplete";
import { SavedAddress } from "~/components/SavedAddress";
import { Text } from "~/components/Themed";
import { PrimaryButton } from "~/components/ui";
import { Icon } from "~/components/ui/Icon";
import { PlaceFlag } from "~/components/viz/PlaceFlag";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { useLocalJurisdictions } from "~/hooks/useLocalJurisdictions";
import { DigestPalette as P, sf } from "~/styles";
import { choiceA11y } from "~/utils/choice-a11y";
import {
  jurisdictionFromAddress,
  jurisdictionText,
  SUPPORTED_STATE_JURISDICTIONS,
} from "~/utils/jurisdiction";
import {
  detectJurisdictionKey,
  localJurisdictionsInState,
  localJurisdictionText,
} from "~/utils/local-government";

type SymbolName = Extract<SymbolViewProps["name"], string>;

function Symbol({
  name,
  size,
  color = P.spark,
}: {
  name: SymbolName;
  size: number;
  color?: string;
}) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <SymbolView
        name={name}
        size={size}
        tintColor={color}
        type="hierarchical"
        weight="semibold"
        resizeMode="scaleAspectFit"
        fallback={<Icon name="pin" size={size * 0.8} color={color} />}
      />
    </View>
  );
}

export function JurisdictionPicker({
  visible,
  selected,
  address,
  onSelect,
  onClose,
  onSaveAddress,
  onClearAddress,
  onOpenLocal,
  elections,
}: {
  visible: boolean;
  selected: ContentJurisdiction;
  address: string | null;
  onSelect: (jurisdiction: ContentJurisdiction) => void;
  onClose: () => void;
  onSaveAddress: (address: string) => void;
  onClearAddress?: () => void;
  /** Omit where city decisions have no place, as on Elections. */
  onOpenLocal?: (jurisdiction: LocalJurisdictionKey) => void;
  /**
   * Choosing a place for an election. Only California has a guide, so the other
   * states say so and cannot be picked.
   */
  elections?: { onOpenBallot?: () => void };
}) {
  const insets = useSafeAreaInsets();
  const { t, language } = useAppTranslation();
  const activeLocals = useLocalJurisdictions();
  const homeState = jurisdictionFromAddress(address);
  const homeCity = detectJurisdictionKey(address);
  const [editing, setEditing] = useState(false);
  // Two flags to a row, inside the margins, with a gap between and room for
  // the ring around the chosen one.
  const { width: screen } = useWindowDimensions();
  const flag = Math.floor((screen - 40 - 14) / 2) - 12;
  const cities = onOpenLocal
    ? SUPPORTED_STATE_JURISDICTIONS.flatMap(localJurisdictionsInState).filter(
        (key) => activeLocals.includes(key),
      )
    : [];

  const close = () => {
    setEditing(false);
    onClose();
  };
  const select = (jurisdiction: ContentJurisdiction) => {
    setEditing(false);
    onSelect(jurisdiction);
  };

  const tile = (jurisdiction: ContentJurisdiction, wide = false) => {
    const item = jurisdictionText(jurisdiction, language);
    const on = selected === jurisdiction;
    const home = homeState === jurisdiction;
    const closed = !!elections && jurisdiction !== "ca";
    const note = closed
      ? t("jurisdictionPicker.noElection")
      : home
        ? t("jurisdictionPicker.homeState")
        : wide
          ? t("jurisdictionPicker.federal")
          : null;
    return (
      <TouchableOpacity
        key={jurisdiction}
        style={[
          s.tile,
          wide ? s.wide : { width: flag + 12 },
          closed && s.closed,
        ]}
        onPress={() => select(jurisdiction)}
        disabled={closed}
        activeOpacity={0.75}
        {...choiceA11y("radio", on, closed)}
        accessibilityLabel={[item.name, note, closed ? null : item.description]
          .filter(Boolean)
          .join(". ")}
        testID={`place-${jurisdiction}`}
      >
        <View>
          <View style={[s.ring, on && s.ringOn]}>
            <PlaceFlag place={jurisdiction} width={wide ? 128 : flag} />
          </View>
          {on ? (
            <View style={s.seal}>
              <SymbolView
                name="checkmark.seal.fill"
                size={30}
                type="palette"
                colors={[P.ink, P.spark]}
                resizeMode="scaleAspectFit"
                fallback={<Icon name="check" size={20} color={P.spark} />}
              />
            </View>
          ) : null}
        </View>
        <View style={wide ? s.wideCopy : s.tileCopy}>
          <Text
            style={[s.place, wide && s.widePlace, on && s.placeOn]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
            maxFontSizeMultiplier={1.3}
          >
            {item.name}
          </Text>
          {note ? (
            <Text
              style={[s.note, home && !closed && s.homeNote]}
              maxFontSizeMultiplier={1.3}
            >
              {note}
            </Text>
          ) : null}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={close}
    >
      <View style={s.page} accessibilityViewIsModal>
        <ScrollView
          contentContainerStyle={[
            s.content,
            { paddingBottom: insets.bottom + 32 },
          ]}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          showsVerticalScrollIndicator={false}
        >
          <View style={s.head}>
            <Text style={s.title} accessibilityRole="header">
              {elections
                ? t("jurisdictionPicker.voteTitle")
                : t("jurisdictionPicker.title")}
            </Text>
            <TouchableOpacity
              onPress={close}
              accessibilityRole="button"
              accessibilityLabel={t("jurisdictionPicker.close")}
              hitSlop={8}
              testID="place-close"
            >
              <Symbol name="xmark.circle.fill" size={34} color={P.quiet} />
            </TouchableOpacity>
          </View>

          {address && !editing ? (
            <SavedAddress
              address={address}
              onChange={() => setEditing(true)}
              onRemove={onClearAddress}
            />
          ) : (
            <AddressAutocomplete
              key={address ?? "none"}
              initialValue={address ?? ""}
              hint={null}
              autoFocus={editing}
              inline
              purpose={elections ? "voting" : "news"}
              onSubmit={(next) => {
                onSaveAddress(next);
                setEditing(false);
              }}
              onCancel={editing ? () => setEditing(false) : undefined}
            />
          )}

          {address && !editing && elections?.onOpenBallot ? (
            <PrimaryButton
              label={t("jurisdictionPicker.ballot")}
              onPress={() => {
                close();
                elections.onOpenBallot?.();
              }}
            />
          ) : null}

          <View style={s.grid} accessibilityRole="radiogroup">
            {elections ? null : tile("federal", true)}
            {SUPPORTED_STATE_JURISDICTIONS.map((state) => tile(state))}
          </View>

          {cities.length > 0 ? (
            <View>
              <Text style={s.heading} accessibilityRole="header">
                {t("jurisdictionPicker.cities")}
              </Text>
              {cities.map((city) => {
                const item = localJurisdictionText(city, language);
                const yours = homeCity === city;
                return (
                  <TouchableOpacity
                    key={city}
                    style={s.city}
                    onPress={() => {
                      setEditing(false);
                      onOpenLocal?.(city);
                    }}
                    activeOpacity={0.75}
                    accessibilityRole="button"
                    accessibilityLabel={[
                      item.body,
                      yours ? t("jurisdictionPicker.yourCity") : null,
                      item.description,
                    ]
                      .filter(Boolean)
                      .join(". ")}
                    accessibilityHint={t("jurisdictionPicker.localHint")}
                    testID={`jurisdiction-local-${city}`}
                  >
                    <Symbol name="building.2.fill" size={34} />
                    <View style={s.cityCopy}>
                      <Text style={s.cityName}>{item.name}</Text>
                      <Text style={s.note}>
                        {yours
                          ? t("jurisdictionPicker.yourCity")
                          : item.description}
                      </Text>
                    </View>
                    <Symbol name="chevron.right" size={18} color={P.quiet} />
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : null}

          {elections ? null : (
            <Text style={s.coverage}>{t("jurisdictionPicker.coverage")}</Text>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: P.canvas },
  content: { paddingHorizontal: 20, paddingTop: 22, gap: 24 },
  head: { flexDirection: "row", alignItems: "center", gap: 12 },
  title: {
    ...sf.heavy,
    flex: 1,
    fontSize: 34,
    lineHeight: 39,
    letterSpacing: -1,
    color: P.inkOnNight,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 20,
  },
  tile: { alignItems: "center", gap: 8 },
  wide: { width: "100%", flexDirection: "row", gap: 18 },
  closed: { opacity: 0.4 },
  // The gold ring sits just off the flag, so none of it is covered.
  ring: {
    padding: 3,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: "transparent",
  },
  ringOn: { borderColor: P.spark },
  tileCopy: { alignItems: "center", gap: 2 },
  wideCopy: { flex: 1, gap: 2 },
  place: {
    ...sf.heavy,
    fontSize: 20,
    lineHeight: 25,
    letterSpacing: -0.4,
    textAlign: "center",
    color: P.inkOnNight,
  },
  widePlace: { fontSize: 24, lineHeight: 29, textAlign: "left" },
  placeOn: { color: P.spark },
  note: { ...sf.medium, fontSize: 15, lineHeight: 20, color: "#CFCFCF" },
  homeNote: { ...sf.bold, color: P.spark },
  seal: { position: "absolute", top: -9, right: -9 },
  heading: {
    ...sf.heavy,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.6,
    color: P.inkOnNight,
    marginBottom: 6,
  },
  city: {
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
    minHeight: 72,
    paddingHorizontal: 4,
  },
  cityCopy: { flex: 1, gap: 2 },
  cityName: { ...sf.bold, fontSize: 20, color: P.inkOnNight },
  coverage: { ...sf.regular, fontSize: 15, lineHeight: 21, color: P.quiet },
});
