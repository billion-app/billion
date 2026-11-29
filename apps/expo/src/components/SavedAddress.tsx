/** The saved address, shown the same way wherever it can be changed. */
import { StyleSheet, TouchableOpacity, View } from "react-native";
import { SymbolView } from "expo-symbols";

import { AddressDetails } from "~/components/AddressDetails";
import { Text } from "~/components/Themed";
import { Icon } from "~/components/ui/Icon";
import { accentAlpha } from "~/design/accent";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestPalette as P, sf } from "~/styles";

export function SavedAddress({
  address,
  onChange,
  onRemove,
}: {
  address: string;
  onChange: () => void;
  onRemove?: () => void;
}) {
  const { t } = useAppTranslation();
  // The street reads first; the town and state follow quietly.
  const [street, ...rest] = address.split(",");
  return (
    <View style={s.wrap}>
      <View
        style={s.disc}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <SymbolView
          name="house.fill"
          size={40}
          tintColor={P.ink}
          resizeMode="scaleAspectFit"
          fallback={<Icon name="home" size={34} color={P.ink} />}
        />
      </View>
      {/* One text, so the address can be selected and read as a whole. */}
      <Text style={s.street} selectable>
        {street}
        {rest.length > 0 ? (
          <Text style={s.town}>
            {/* The comma stays in the text, but the new line replaces it. */}
            <Text style={s.comma}>,</Text>
            {`\n${rest.join(",").trim()}`}
          </Text>
        ) : null}
      </Text>
      <View style={s.actions}>
        <TouchableOpacity
          style={s.change}
          onPress={onChange}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={t("address.change")}
        >
          <SymbolView
            name="pencil"
            size={18}
            tintColor={P.ink}
            fallback={<Icon name="edit" size={18} color={P.ink} />}
          />
          <Text style={s.changeText}>{t("address.change")}</Text>
        </TouchableOpacity>
        {onRemove ? (
          <TouchableOpacity
            style={s.remove}
            onPress={onRemove}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={t("address.clear")}
          >
            <SymbolView
              name="trash"
              size={22}
              tintColor={P.spark}
              fallback={<Icon name="trash" size={22} color={P.spark} />}
            />
          </TouchableOpacity>
        ) : null}
      </View>
      <AddressDetails address={address} />
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { alignItems: "center", gap: 14 },
  disc: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: P.spark,
    alignItems: "center",
    justifyContent: "center",
  },
  street: {
    ...sf.heavy,
    fontSize: 24,
    lineHeight: 29,
    letterSpacing: -0.5,
    textAlign: "center",
    color: P.inkOnNight,
  },
  comma: { color: "transparent" },
  town: { ...sf.medium, fontSize: 19, color: P.quiet },
  actions: { flexDirection: "row", alignItems: "center", gap: 12 },
  change: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 22,
    borderRadius: 24,
    backgroundColor: P.spark,
  },
  changeText: { ...sf.bold, fontSize: 17, color: P.ink },
  remove: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: accentAlpha(0.5),
    alignItems: "center",
    justifyContent: "center",
  },
});
