/**
 * Location settings — the one place to see and change the saved address. The
 * same address centers local news and seeds ballot lookups, so the copy names
 * both uses and asks for the registered address only where ballots need it.
 *
 * The field is `AddressAutocomplete`, so this screen offers the same native
 * "Use my location" shortcut as the rest of the app while keeping typed entry
 * available: a GPS fix finds where the person is, and registration is not
 * always the same place.
 */
import { useState } from "react";
import { Alert, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";

import { AddressAutocomplete } from "~/components/AddressAutocomplete";
import { SavedAddress } from "~/components/SavedAddress";
import { Text } from "~/components/Themed";
import { GhostButton, ScreenShell } from "~/components/ui";
import { Icon } from "~/components/ui/Icon";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { useUserAddress } from "~/hooks/useUserAddress";
import { DigestPalette as P, sf } from "~/styles";

export default function LocationScreen() {
  const { t } = useAppTranslation();
  const router = useRouter();
  const [saveError, setSaveError] = useState(false);
  const { address, setAddress, clearAddress, isLoading } = useUserAddress();
  const [editing, setEditing] = useState(false);

  const save = (next: string) => {
    setSaveError(false);
    void setAddress(next)
      .then(() => setEditing(false))
      .catch(() => setSaveError(true));
  };

  const confirmClear = () => {
    Alert.alert(t("location.removeTitle"), t("location.removeBody"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("location.removeAction"),
        style: "destructive",
        onPress: () => {
          void clearAddress()
            .then(() => setEditing(false))
            .catch(() => Alert.alert(t("location.removeFailed")));
        },
      },
    ]);
  };

  const editingForm = editing || !address;

  return (
    <ScreenShell title={t("location.title")}>
      <View style={s.page}>
        {editingForm ? (
          <View
            style={s.hero}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <SymbolView
              name="mappin.and.ellipse"
              size={84}
              tintColor={P.spark}
              type="hierarchical"
              resizeMode="scaleAspectFit"
              fallback={<Icon name="pin" size={72} color={P.spark} />}
            />
          </View>
        ) : null}
        <Text style={s.lead}>{t("location.short")}</Text>

        {isLoading ? null : editingForm ? (
          <AddressAutocomplete
            initialValue={address ?? ""}
            onSubmit={save}
            onCancel={address ? () => setEditing(false) : undefined}
            hint={null}
            autoFocus={false}
            submitLabel={t("common.save")}
          />
        ) : (
          <SavedAddress
            address={address}
            onChange={() => setEditing(true)}
            onRemove={confirmClear}
          />
        )}

        {saveError && (
          <Text accessibilityRole="alert" style={s.lead}>
            {t("location.saveFailed")}
          </Text>
        )}

        <View style={s.privacy}>
          <SymbolView
            name="lock.fill"
            size={22}
            tintColor={P.quiet}
            fallback={<Icon name="lock" size={20} color={P.quiet} />}
          />
          <Text style={s.fineprint}>{t("location.stored")}</Text>
        </View>
        <GhostButton
          label={t("location.privacyLink")}
          onPress={() => router.push("/settings/privacy")}
          color={P.spark}
        />
      </View>
    </ScreenShell>
  );
}

const s = StyleSheet.create({
  page: { gap: 24 },
  hero: { alignItems: "center", paddingTop: 8 },
  lead: {
    ...sf.medium,
    fontSize: 19,
    lineHeight: 27,
    textAlign: "center",
    color: P.inkOnNight,
  },
  privacy: { flexDirection: "row", gap: 12, paddingTop: 8 },
  fineprint: {
    ...sf.regular,
    flex: 1,
    fontSize: 15,
    lineHeight: 21,
    color: P.quiet,
  },
});
