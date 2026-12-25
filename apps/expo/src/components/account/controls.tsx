/** Buttons, notices and fields shared by the sign-in sheet and account settings. */
import type { SFSymbol } from "expo-symbols";
import type { TextInputProps } from "react-native";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { SymbolView } from "expo-symbols";

import { Text } from "~/components/Themed";
import { accent } from "~/design/accent";
import { DigestPalette as P, sf } from "~/styles";

export function PasskeyGlyph() {
  return (
    <SymbolView
      name="person.badge.key.fill"
      size={20}
      tintColor="#000000"
      resizeMode="scaleAspectFit"
      style={s.glyph}
    />
  );
}

export function Notice({ symbol, text }: { symbol: SFSymbol; text: string }) {
  return (
    <View style={s.notice} accessible accessibilityRole="alert">
      <SymbolView
        name={symbol}
        size={18}
        tintColor={accent.main}
        resizeMode="scaleAspectFit"
        style={s.noticeIcon}
      />
      <Text style={s.noticeText}>{text}</Text>
    </View>
  );
}

export function WhiteButton({
  label,
  icon,
  besideApple = false,
  busy = false,
  disabled = false,
  onPress,
}: {
  label: string;
  icon?: React.ReactNode;
  /** Matches the label size iOS draws in the Apple button at this height. */
  besideApple?: boolean;
  busy?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, busy }}
      style={({ pressed }) => [
        s.white,
        disabled && !busy && s.dimmed,
        pressed && s.pressed,
      ]}
    >
      {busy ? (
        <ActivityIndicator color="#000000" />
      ) : (
        <>
          {icon}
          <Text
            style={[s.whiteLabel, besideApple && s.appleSized]}
            {...(besideApple && {
              numberOfLines: 1,
              adjustsFontSizeToFit: true,
              minimumFontScale: 0.75,
            })}
          >
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

export function SecondaryButton({
  label,
  disabled = false,
  onPress,
}: {
  label: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        s.secondary,
        disabled && s.dimmed,
        pressed && s.pressed,
      ]}
    >
      <Text style={s.secondaryLabel}>{label}</Text>
    </Pressable>
  );
}

/** A quiet text button, for a way out that shouldn't compete with the main one. */
export function TextButton({
  label,
  quiet = false,
  disabled = false,
  onPress,
}: {
  label: string;
  /** Gray, for the lesser of two text buttons. */
  quiet?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      hitSlop={8}
      style={({ pressed }) => [
        s.text,
        disabled && s.dimmed,
        pressed && s.textPressed,
      ]}
    >
      <Text style={[s.textLabel, quiet && s.textQuiet]}>{label}</Text>
    </Pressable>
  );
}

export function Field(props: TextInputProps) {
  return (
    <TextInput
      placeholderTextColor={P.quiet}
      {...props}
      style={[s.input, props.style]}
    />
  );
}

export const controls = StyleSheet.create({
  label: { ...sf.semibold, fontSize: 15, color: P.inkOnNight },
  hint: { ...sf.regular, fontSize: 13, lineHeight: 18, color: P.quiet },
  dimmed: { opacity: 0.45 },
});

const s = StyleSheet.create({
  white: {
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  whiteLabel: {
    ...sf.semibold,
    fontSize: 17,
    color: "#000000",
    textAlign: "center",
    flexShrink: 1,
  },
  appleSized: { ...sf.medium, fontSize: 20 },
  glyph: { width: 22, height: 22 },
  secondary: {
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: "#3A3A3C",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  secondaryLabel: {
    ...sf.semibold,
    fontSize: 17,
    color: P.inkOnNight,
    textAlign: "center",
  },
  text: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  textLabel: {
    ...sf.semibold,
    fontSize: 15,
    color: accent.main,
    textAlign: "center",
  },
  textQuiet: { color: P.quiet },
  textPressed: { opacity: 0.6 },
  pressed: { opacity: 0.8, transform: [{ scale: 0.985 }] },
  dimmed: { opacity: 0.45 },
  input: {
    ...sf.regular,
    fontSize: 17,
    color: P.inkOnNight,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  notice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    paddingVertical: 6,
  },
  noticeIcon: { width: 18, height: 18, marginTop: 2 },
  noticeText: {
    ...sf.medium,
    flex: 1,
    fontSize: 15,
    lineHeight: 21,
    color: P.inkOnNight,
  },
});
