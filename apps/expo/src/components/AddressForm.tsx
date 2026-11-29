import { useState } from "react";
import {
  ActivityIndicator,
  LayoutAnimation,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SymbolView } from "expo-symbols";

import { PinMark } from "~/components/digest/CraftMarks";
import { Text } from "~/components/Themed";
import { InkRule } from "~/components/viz/Ink";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestPalette, sf } from "~/styles";

/**
 * What the address is for. Ballot lookups need the registered voting address;
 * the news menus only need somewhere to center local coverage, so their
 * fallback copy must not tell people to find their registration.
 */
export type AddressPurpose = "voting" | "news";

export interface AddressFormProps {
  /** Initial text to seed the field (e.g. the currently stored address). */
  initialValue?: string;
  /** Commit the address after the voter confirms it. */
  onSubmit: (address: string) => void;
  /** Leave without committing. Renders a visible Cancel action when set. */
  onCancel?: () => void;
  /**
   * Optional field hint. Pass `null` to hide — Elections empty state carries
   * the editorial lead elsewhere so we don't repeat "enter your address".
   * Omit for the default one-liner.
   */
  hint?: string | null;
  autoFocus?: boolean;
  /** Menu/sheet field: compact type, Save, and Cancel. No Look Up chrome. */
  inline?: boolean;
  /** Label for the full-size commit button. Defaults to "Look Up". */
  submitLabel?: string;
  /** Defaults to `news` for inline menus and `voting` for the full field. */
  purpose?: AddressPurpose;
}

interface AddressLocation {
  resolve: () => Promise<string | null>;
  cancel: () => void;
  locating: boolean;
  resolving: boolean;
  errorMessage: string | null;
}

export function AddressForm({
  initialValue = "",
  onSubmit,
  onCancel,
  hint: hintProp,
  autoFocus = true,
  inline = false,
  submitLabel,
  location,
}: AddressFormProps & { location?: AddressLocation }) {
  const { t } = useAppTranslation();
  const hint = hintProp === undefined ? t("address.defaultHint") : hintProp;
  const [input, setInput] = useState(initialValue);
  // Set when device location wrote the draft; cleared once the person edits.
  const [suggested, setSuggested] = useState(false);
  const locating = location?.locating ?? false;
  const resolving = location?.resolving ?? false;
  const busy = locating || resolving;
  const draft = input.trim();
  const placeholder = inline
    ? t("address.placeholder")
    : t("address.registeredPlaceholder");
  const commitLabel = inline
    ? t("common.save")
    : (submitLabel ?? t("address.lookUp"));

  const commit = () => {
    if (!draft) return;
    location?.cancel();
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setSuggested(false);
    setInput(draft);
    onSubmit(draft);
  };

  const edit = (value: string) => {
    location?.cancel();
    setSuggested(false);
    setInput(value);
  };

  // Location only fills the draft. The person still reviews and commits it.
  const captureLocation = async () => {
    setSuggested(false);
    const address = await location?.resolve();
    if (!address) return;
    setInput(address);
    setSuggested(true);
  };

  const cancel = () => {
    location?.cancel();
    onCancel?.();
  };

  const errorMessage = location?.errorMessage;
  const statusMessage = locating
    ? t("address.finding")
    : resolving
      ? t("address.confirming")
      : suggested
        ? t("address.checkDraft", { action: commitLabel })
        : null;
  const locationStatus = errorMessage ? (
    <Text accessibilityRole="alert" style={s.statusText}>
      {errorMessage}
    </Text>
  ) : statusMessage ? (
    <Text accessibilityLiveRegion="polite" style={s.statusText}>
      {statusMessage}
    </Text>
  ) : null;

  // Once there is a draft, saving it is the main action and this steps back.
  const lead = !draft;
  return (
    <View style={s.wrap}>
      {hint ? <Text style={s.hint}>{hint}</Text> : null}
      {location ? (
        <TouchableOpacity
          style={[s.locate, !lead && s.locateQuiet, busy && s.busy]}
          disabled={busy}
          onPress={() => void captureLocation()}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={t("address.useLocation")}
          accessibilityState={{ disabled: busy, busy }}
        >
          {busy ? (
            <ActivityIndicator
              size="small"
              color={lead ? DigestPalette.ink : DigestPalette.spark}
            />
          ) : (
            <SymbolView
              name="location.fill"
              size={22}
              tintColor={lead ? DigestPalette.ink : DigestPalette.spark}
              fallback={
                <PinMark
                  size={18}
                  color={lead ? DigestPalette.ink : DigestPalette.spark}
                />
              }
            />
          )}
          <Text style={[s.locateText, !lead && s.locateTextQuiet]}>
            {t("address.useLocation")}
          </Text>
        </TouchableOpacity>
      ) : null}
      <View>
        <View style={s.search}>
          <SymbolView
            name="magnifyingglass"
            size={22}
            tintColor={DigestPalette.quiet}
            fallback={<PinMark size={18} color={DigestPalette.quiet} />}
          />
          <TextInput
            selectionColor={DigestPalette.spark}
            style={s.input}
            placeholder={placeholder}
            accessibilityLabel={placeholder}
            placeholderTextColor={DigestPalette.quiet}
            value={input}
            onChangeText={edit}
            autoComplete="street-address"
            textContentType="fullStreetAddress"
            autoFocus={autoFocus}
            returnKeyType="done"
            onSubmitEditing={commit}
          />
        </View>
        <InkRule seed="address" flush />
      </View>
      {/* A long address is cut off in the field, so show all of it. */}
      {draft && (suggested || !inline) ? (
        <Text testID="address-draft" selectable style={s.draft}>
          {draft}
        </Text>
      ) : null}
      {locationStatus}
      <TouchableOpacity
        style={[s.save, !draft && s.saveOff]}
        disabled={!draft}
        onPress={commit}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityState={{ disabled: !draft }}
      >
        <Text style={[s.saveText, !draft && s.saveTextOff]}>{commitLabel}</Text>
      </TouchableOpacity>
      {onCancel ? (
        <TouchableOpacity
          style={s.cancel}
          onPress={cancel}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={t("common.cancel")}
        >
          <Text style={s.cancelText}>{t("common.cancel")}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 12 },
  hint: {
    ...sf.regular,
    fontSize: 17,
    lineHeight: 24,
    color: DigestPalette.quiet,
  },
  locate: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    minHeight: 56,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: DigestPalette.spark,
    backgroundColor: DigestPalette.spark,
  },
  locateQuiet: { backgroundColor: "transparent" },
  busy: { opacity: 0.7 },
  locateText: { ...sf.bold, fontSize: 18, color: DigestPalette.ink },
  locateTextQuiet: { color: DigestPalette.spark },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 4,
    paddingHorizontal: 4,
  },
  input: {
    flex: 1,
    minHeight: 52,
    color: DigestPalette.inkOnNight,
    ...sf.semibold,
    fontSize: 18,
  },
  draft: {
    ...sf.medium,
    fontSize: 17,
    lineHeight: 24,
    color: DigestPalette.inkOnNight,
  },
  statusText: {
    ...sf.regular,
    fontSize: 16,
    lineHeight: 22,
    color: DigestPalette.inkOnNight,
  },
  save: {
    minHeight: 56,
    borderRadius: 28,
    backgroundColor: DigestPalette.spark,
    alignItems: "center",
    justifyContent: "center",
  },
  saveOff: {
    backgroundColor: "transparent",
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.18)",
  },
  saveText: { ...sf.bold, fontSize: 18, color: DigestPalette.ink },
  saveTextOff: { color: DigestPalette.quiet },
  cancel: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  cancelText: { ...sf.semibold, fontSize: 17, color: DigestPalette.spark },
});
