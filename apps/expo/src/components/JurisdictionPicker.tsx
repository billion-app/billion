import { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { ContentJurisdiction } from "~/utils/jurisdiction";
import type { LocalJurisdictionKey } from "~/utils/local-government";
import { AddressAutocomplete } from "~/components/AddressAutocomplete";
import { Text } from "~/components/Themed";
import { Icon } from "~/components/ui";
import { IconBadge } from "~/components/ui/Icon";
import { PlaceFlag } from "~/components/viz/PlaceFlag";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { useLocalJurisdictions } from "~/hooks/useLocalJurisdictions";
import {
  DigestHair,
  DigestPalette,
  DigestShadow,
  DigestSpace,
  sf,
} from "~/styles";
import { choiceA11y } from "~/utils/choice-a11y";
import {
  jurisdictionFromAddress,
  jurisdictionText,
  SUPPORTED_STATE_JURISDICTIONS,
} from "~/utils/jurisdiction";
import {
  detectJurisdictionKey,
  LOCAL_JURISDICTIONS,
  localJurisdictionsInState,
  localJurisdictionText,
} from "~/utils/local-government";

export function JurisdictionPicker({
  visible,
  selected,
  address,
  onSelect,
  onClose,
  onSaveAddress,
  onClearAddress,
  onOpenLocal,
}: {
  visible: boolean;
  selected: ContentJurisdiction;
  address: string | null;
  onSelect: (jurisdiction: ContentJurisdiction) => void;
  onClose: () => void;
  onSaveAddress: (address: string) => void;
  onClearAddress?: () => void;
  onOpenLocal: (jurisdiction: LocalJurisdictionKey) => void;
}) {
  const insets = useSafeAreaInsets();
  const { t } = useAppTranslation();
  const activeLocals = useLocalJurisdictions();
  const homeJurisdiction = jurisdictionFromAddress(address);
  const homeLocal = detectJurisdictionKey(address);
  const [editingAddress, setEditingAddress] = useState(false);

  const close = () => {
    setEditingAddress(false);
    onClose();
  };

  const select = (jurisdiction: ContentJurisdiction) => {
    setEditingAddress(false);
    onSelect(jurisdiction);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={close}
    >
      <View style={s.modal}>
        <Pressable
          style={s.scrim}
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel={t("jurisdictionPicker.close")}
        />
        <View
          style={[s.sheet, { paddingBottom: Math.max(insets.bottom, 24) }]}
          accessibilityViewIsModal
        >
          <View style={s.handle} />
          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={s.title} accessibilityRole="header">
              {t("jurisdictionPicker.title")}
            </Text>
            <Text style={s.intro}>{t("jurisdictionPicker.intro")}</Text>

            {editingAddress ? (
              <View style={s.addressBlock}>
                <AddressAutocomplete
                  key={address ?? "none"}
                  initialValue={address ?? ""}
                  hint={null}
                  autoFocus
                  inline
                  onSubmit={(next) => {
                    onSaveAddress(next);
                    setEditingAddress(false);
                  }}
                  onCancel={() => setEditingAddress(false)}
                />
              </View>
            ) : (
              <TouchableOpacity
                style={s.addressRow}
                onPress={() => setEditingAddress(true)}
                activeOpacity={0.82}
                accessibilityRole="button"
                accessibilityLabel={
                  address
                    ? `${t("address.change")}. ${address}`
                    : t("address.set")
                }
              >
                <IconBadge name="pin" size={40} />
                <Text style={s.addressLine} numberOfLines={1}>
                  {address ?? t("address.set")}
                </Text>
                {address && onClearAddress ? (
                  <TouchableOpacity
                    onPress={onClearAddress}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={t("address.clear")}
                  >
                    <Text style={s.addressClear}>✕</Text>
                  </TouchableOpacity>
                ) : null}
              </TouchableOpacity>
            )}

            <Text style={s.groupLabel} accessibilityRole="header">
              {t("jurisdictionPicker.federal")}
            </Text>
            <JurisdictionOption
              jurisdiction="federal"
              selected={selected === "federal"}
              onPress={() => select("federal")}
            />

            <Text style={s.groupLabel} accessibilityRole="header">
              {t("jurisdictionPicker.states")}
            </Text>
            {SUPPORTED_STATE_JURISDICTIONS.map((jurisdiction) => {
              const locals = localJurisdictionsInState(jurisdiction).filter(
                (key) => activeLocals.includes(key),
              );
              return (
                <View key={jurisdiction}>
                  <JurisdictionOption
                    jurisdiction={jurisdiction}
                    selected={selected === jurisdiction}
                    isHome={homeJurisdiction === jurisdiction}
                    onPress={() => select(jurisdiction)}
                  />
                  {locals.length > 0 ? (
                    <View style={s.localGroup}>
                      {locals.map((local) => (
                        <LocalJurisdictionOption
                          key={local}
                          jurisdiction={local}
                          isHome={homeLocal === local}
                          onPress={() => {
                            setEditingAddress(false);
                            onOpenLocal(local);
                          }}
                        />
                      ))}
                    </View>
                  ) : null}
                </View>
              );
            })}

            <View style={s.coverageNote}>
              <Icon name="info" size={16} color={DigestPalette.quiet} />
              <Text style={s.coverageText}>
                {t("jurisdictionPicker.coverage")}
              </Text>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function JurisdictionOption({
  jurisdiction,
  selected,
  isHome,
  onPress,
}: {
  jurisdiction: ContentJurisdiction;
  selected: boolean;
  isHome?: boolean;
  onPress: () => void;
}) {
  const { language, t } = useAppTranslation();
  const item = jurisdictionText(jurisdiction, language);
  return (
    <TouchableOpacity
      style={s.option}
      onPress={onPress}
      activeOpacity={0.7}
      {...choiceA11y("radio", selected)}
      accessibilityLabel={[
        item.name,
        isHome ? t("jurisdictionPicker.yourState") : null,
        item.description,
      ]
        .filter(Boolean)
        .join(". ")}
    >
      <View style={[s.ring, selected && s.ringSelected]}>
        <PlaceFlag place={jurisdiction} width={84} />
      </View>
      <View style={s.optionCopy}>
        {isHome ? (
          <Text style={s.home}>{t("jurisdictionPicker.yourState")}</Text>
        ) : null}
        <Text style={[s.optionTitle, selected && s.optionTitleSelected]}>
          {item.name}
        </Text>
        <Text style={s.optionDescription}>{item.description}</Text>
      </View>
      {selected ? (
        <View style={s.tick}>
          <Icon name="check" size={18} color="#000000" />
        </View>
      ) : null}
    </TouchableOpacity>
  );
}

function LocalJurisdictionOption({
  jurisdiction,
  isHome,
  onPress,
}: {
  jurisdiction: LocalJurisdictionKey;
  isHome: boolean;
  onPress: () => void;
}) {
  const { language, t } = useAppTranslation();
  const item = localJurisdictionText(jurisdiction, language);
  const state = jurisdictionText(
    LOCAL_JURISDICTIONS[jurisdiction].state,
    language,
  ).name;
  const title = isHome
    ? `${item.name} · ${t("jurisdictionPicker.yourCity")}`
    : item.name;
  return (
    <TouchableOpacity
      style={s.localOption}
      onPress={onPress}
      activeOpacity={0.82}
      accessibilityRole="button"
      accessibilityLabel={t("jurisdictionPicker.localA11y", {
        body: item.body,
        state,
        description: item.description,
      })}
      accessibilityHint={t("jurisdictionPicker.localHint")}
      testID={`jurisdiction-local-${jurisdiction}`}
    >
      <View
        style={s.localMark}
        accessible={false}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <IconBadge name="scale" size={34} />
      </View>
      <View style={s.optionCopy}>
        <Text style={s.localTitle}>{title}</Text>
        <Text style={s.localDescription}>{item.description}</Text>
      </View>
      <Icon name="chevR" size={16} color={DigestPalette.quiet} />
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  modal: { flex: 1, justifyContent: "flex-end" },
  scrim: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: DigestHair.menuScrim,
  },
  sheet: {
    maxHeight: "82%",
    backgroundColor: DigestPalette.canvas,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: DigestSpace.screenPadX,
    paddingTop: 10,
    borderWidth: 1,
    borderColor: DigestHair.menuBorder,
    ...DigestShadow.menu,
  },
  handle: {
    width: 38,
    height: 5,
    borderRadius: 3,
    backgroundColor: DigestHair.sectionRule,
    alignSelf: "center",
    marginBottom: 24,
  },
  title: {
    ...sf.heavy,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.7,
    color: DigestPalette.inkOnNight,
  },
  intro: {
    ...sf.regular,
    fontSize: 15,
    lineHeight: 23,
    color: DigestPalette.quiet,
    marginTop: 6,
    marginBottom: 22,
  },
  addressBlock: {
    marginBottom: 20,
  },
  addressRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 40,
    marginBottom: 20,
    gap: 12,
  },
  addressLine: {
    flex: 1,
    ...sf.semibold,
    fontSize: 17,
    color: DigestPalette.inkOnNight,
  },
  addressClear: {
    ...sf.regular,
    fontSize: 13,
    color: DigestPalette.quiet,
  },
  groupLabel: {
    ...sf.bold,
    marginTop: 10,
    marginBottom: 6,
    fontSize: 17,
    color: DigestPalette.quiet,
  },
  option: {
    minHeight: 92,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingVertical: 10,
  },
  ring: {
    padding: 3,
    borderRadius: 15,
    borderWidth: 3,
    borderColor: "transparent",
  },
  // A state's cities sit under it, set in from the flags.
  localGroup: {
    marginLeft: 40,
    marginBottom: 12,
    gap: 4,
  },
  localOption: {
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
  },
  localMark: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  localTitle: {
    ...sf.semibold,
    fontSize: 15,
    lineHeight: 20,
    color: DigestPalette.inkOnNight,
  },
  localDescription: {
    ...sf.regular,
    fontSize: 13,
    lineHeight: 18,
    color: DigestPalette.quiet,
    marginTop: 2,
  },
  ringSelected: { borderColor: DigestPalette.spark },
  tick: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: DigestPalette.spark,
  },
  home: { ...sf.bold, fontSize: 13, color: DigestPalette.spark },
  optionTitleSelected: { color: DigestPalette.spark },
  optionCopy: { flex: 1, minWidth: 0 },
  optionTitle: {
    ...sf.heavy,
    fontSize: 22,
    lineHeight: 27,
    letterSpacing: -0.4,
    color: DigestPalette.inkOnNight,
  },
  optionDescription: {
    ...sf.regular,
    fontSize: 15,
    lineHeight: 20,
    color: DigestPalette.quiet,
    marginTop: 2,
  },
  coverageNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    paddingHorizontal: 4,
  },
  coverageText: {
    flex: 1,
    ...sf.regular,
    fontSize: 13,
    lineHeight: 20,
    color: DigestPalette.quiet,
  },
});
