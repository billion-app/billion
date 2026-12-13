/**
 * The debate's small shared pieces: its quiet colours, a writer's avatar, the
 * pills and the sheet every composer opens in.
 */
import type { ReactNode } from "react";
import type {
  StyleProp,
  TextInputProps,
  TextStyle,
  ViewStyle,
} from "react-native";
import { useEffect, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";

import type { DebateMascot } from "@acme/validators/debate";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestPalette as P, sf } from "~/styles";
import { Glyph } from "./glyphs";
import { Mascot } from "./Mascot";

/** Black ground, white words, one grey and a hairline. */
export const D = {
  ground: "#101010",
  text: "#FAFAFA",
  /** Names, pure white so they stay sharp on black. */
  name: "#FFFFFF",
  soft: "#A1A1AA",
  line: "rgba(243,245,247,0.13)",
  edge: "rgba(255,255,255,0.22)",
  field: "#1C1C1E",
  /** Action symbols sit just behind the words. */
  icon: "#FAFAFA",
  /** The line joining a post to its replies. */
  thread: "#35383B",
  /** Words their writer no longer holds, left to recede. */
  faded: "#71717A",
  /**
   * The two answers to the question. Blue and pink, so neither reads as
   * approval or warning, and neither is mistaken for a kind of reply.
   */
  yes: "#0A84FF",
  no: "#FF4FA0",
  /** Red and green mean only what a reply does: challenges or backs up. */
  challenge: "#FF453A",
  backUp: "#30D158",
  /** Something waits on the reader. */
  due: "#FF9F0A",
  /** A refused action or a field over its limit. */
  error: "#FF6B5E",
  /** The words a reply answers, marked in its target. */
  marked: "rgba(255,214,10,0.30)",
  handle: "#FFD60A",
  page: 16,
} as const;

export { Glyph };
export type { DebateSymbol } from "./glyphs";

/** A writer's picture; Billion wears its initial on the theme colour. */
export function Face({
  name,
  mascot,
  billion,
  official,
  size = 36,
}: {
  name: string | null;
  mascot?: DebateMascot | null;
  billion?: boolean;
  /** An official source is a document, not a person. */
  official?: boolean;
  size?: number;
}) {
  return (
    <View
      style={{
        width: size,
        height: size,
        // The same rounded tile as the characters are drawn on.
        borderRadius: size * 0.28,
        backgroundColor: billion ? P.spark : "#333333",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {official ? (
        <Glyph name="document" size={size * 0.6} color={D.soft} />
      ) : billion ? (
        <Text
          allowFontScaling={false}
          style={{ ...sf.bold, fontSize: size * 0.44, color: "#000000" }}
        >
          B
        </Text>
      ) : name ? (
        <Mascot name={name} mascot={mascot} size={size} />
      ) : null}
    </View>
  );
}

/**
 * The debate's text field, with a white caret. iOS leaves an auto-focused field
 * its system blue when the colour is there from the first render, so each field
 * sets it just after appearing.
 */
export function Field(props: TextInputProps) {
  const [caret, setCaret] = useState<string>();
  useEffect(() => {
    const timer = setTimeout(() => setCaret(D.text), 50);
    return () => clearTimeout(timer);
  }, []);
  return (
    <TextInput
      placeholderTextColor={D.soft}
      {...props}
      selectionColor={caret}
    />
  );
}

/** An outline choice that fills white when picked. */
export function Choice({
  label,
  selected,
  onPress,
  color,
  grow = false,
  small = false,
  testID,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** Fill used when picked; white unless the choice has its own colour. */
  color?: string;
  grow?: boolean;
  small?: boolean;
  testID?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      testID={testID}
      hitSlop={small ? { top: 6, bottom: 6 } : undefined}
      style={({ pressed }) => [
        s.choice,
        small && s.choiceSmall,
        grow && { flex: 1 },
        selected && {
          backgroundColor: color ?? D.text,
          borderColor: color ?? D.text,
        },
        pressed && { opacity: 0.6 },
      ]}
    >
      <Text
        style={[
          s.choiceText,
          small && { fontSize: 15 },
          selected && { color: "#000000" },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function TextButton({
  label,
  onPress,
  color = D.text,
  disabled,
  style,
  testID,
}: {
  label: string;
  onPress: () => void;
  color?: string;
  disabled?: boolean;
  style?: StyleProp<TextStyle>;
  testID?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      testID={testID}
      style={({ pressed }) => [s.textButton, pressed && { opacity: 0.5 }]}
    >
      <Text
        style={[s.textButtonText, { color: disabled ? D.soft : color }, style]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** The white pill that commits something. */
export function SolidButton({
  label,
  onPress,
  disabled,
  style,
  testID,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      testID={testID}
      style={({ pressed }) => [
        s.solid,
        disabled && { opacity: 0.35 },
        pressed && { opacity: 0.7 },
        style,
      ]}
    >
      <Text style={s.solidText}>{label}</Text>
    </Pressable>
  );
}

/**
 * A page sheet with its actions in the header, so the keyboard can never cover
 * the button that sends what was typed.
 */
export function Sheet({
  title,
  onClose,
  action,
  closeLabel,
  glow,
  children,
}: {
  title: string;
  onClose: () => void;
  action?: ReactNode;
  closeLabel?: string;
  /** A colour that washes down from the top of a deeper black. */
  glow?: string;
  children: ReactNode;
}) {
  const { t } = useAppTranslation();
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible
      animationType="slide"
      presentationStyle="pageSheet"
      allowSwipeDismissal
      onRequestClose={onClose}
    >
      <View
        style={[s.sheet, glow ? s.sheetDeep : null]}
        accessibilityViewIsModal
      >
        {glow ? (
          <LinearGradient
            // The colour at a quarter strength, gone by the middle.
            colors={[`${glow}55`, `${glow}14`, "#0A090C00"]}
            locations={[0, 0.3, 0.62]}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
        ) : null}
        <View
          style={[
            s.sheetBar,
            glow ? { borderBottomColor: "transparent" } : null,
            { paddingTop: Platform.OS === "ios" ? 12 : insets.top + 8 },
          ]}
        >
          <View style={s.sheetSide}>
            <TextButton
              label={closeLabel ?? t("debate.cancel")}
              onPress={onClose}
              testID="debate-sheet-close"
              style={sf.regular}
            />
          </View>
          <Text style={s.sheetTitle} accessibilityRole="header">
            {title}
          </Text>
          <View style={[s.sheetSide, { alignItems: "flex-end" }]}>
            {action}
          </View>
        </View>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          contentContainerStyle={{
            paddingBottom: insets.bottom + 40,
          }}
        >
          {children}
        </ScrollView>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  choice: {
    minHeight: 40,
    minWidth: 64,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: D.edge,
    alignItems: "center",
    justifyContent: "center",
  },
  choiceSmall: {
    minHeight: 34,
    minWidth: 56,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  choiceText: { ...sf.semibold, fontSize: 15, color: D.text },
  textButton: { minHeight: 32, justifyContent: "center" },
  textButtonText: { ...sf.semibold, fontSize: 16 },
  solid: {
    minHeight: 48,
    borderRadius: 12,
    paddingHorizontal: 20,
    backgroundColor: D.text,
    alignItems: "center",
    justifyContent: "center",
  },
  solidText: { ...sf.bold, fontSize: 16, color: "#000000" },
  sheet: { flex: 1, backgroundColor: "#181818" },
  sheetDeep: { backgroundColor: "#0A090C" },
  sheetBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: D.page,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: D.line,
  },
  sheetSide: { width: 84 },
  sheetTitle: {
    ...sf.bold,
    flex: 1,
    fontSize: 16,
    color: D.text,
    textAlign: "center",
  },
});
