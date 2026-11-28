/**
 * Pick the app's colour. Each one is an object you can turn, of the thing its
 * name says; looking changes nothing until the button is pressed.
 */
import { useEffect, useState } from "react";
import { Alert, StyleSheet, TouchableOpacity, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Stack, useNavigation, useRouter } from "expo-router";

import type { AccentId } from "~/design/accent";
import ThemeStage from "~/components/theme-stage/ThemeStage";
import { Text } from "~/components/Themed";
import { NavHeader } from "~/components/ui";
import { ACCENT_IDS, accentId, ACCENTS } from "~/design/accent";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestSpace, DigestPalette as P, sf } from "~/styles";
import { choiceA11y } from "~/utils/choice-a11y";
import { chooseAccent } from "~/utils/choose-accent";

export default function AppearanceScreen() {
  const { t } = useAppTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const still = useReducedMotion();
  const [shown, setShown] = useState<AccentId>(accentId);
  const [applying, setApplying] = useState(false);
  // A sideways drag turns the object, so it must not also go back. The swipe
  // belongs to the stack around this one too; the back button remains.
  const navigation = useNavigation();
  useEffect(() => {
    const outer = navigation.getParent();
    outer?.setOptions({ gestureEnabled: false });
    return () => outer?.setOptions({ gestureEnabled: true });
  }, [navigation]);
  const theme = ACCENTS[shown];
  const name = t(`theme.name.${shown}`);
  const current = shown === accentId;

  const apply = () => {
    setApplying(true);
    void chooseAccent(shown).catch(() => {
      setApplying(false);
      Alert.alert(t("theme.reopenTitle"), t("theme.reopenBody"));
    });
  };

  return (
    <View style={s.screen}>
      <Stack.Screen options={{ gestureEnabled: false }} />
      <NavHeader title={t("theme.title")} onBack={() => router.back()} />
      <View
        style={s.stage}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        testID="theme-stage"
      >
        <ThemeStage
          id={shown}
          still={still}
          dom={{
            style: s.web,
            bounces: false,
            scrollEnabled: false,
            contentInsetAdjustmentBehavior: "never",
            injectedJavaScriptBeforeContentLoaded:
              "document.documentElement.style.backgroundColor = '#000'; true;",
          }}
        />
      </View>
      <View style={[s.panel, { paddingBottom: insets.bottom + 16 }]}>
        <Text
          style={[s.name, { color: theme.main }]}
          maxFontSizeMultiplier={1.4}
          accessibilityRole="header"
        >
          {name}
        </Text>
        <View style={s.swatches} accessibilityRole="radiogroup">
          {ACCENT_IDS.map((id) => {
            const selected = id === shown;
            return (
              <TouchableOpacity
                key={id}
                style={[s.ring, selected && s.ringOn]}
                onPress={() => setShown(id)}
                activeOpacity={0.8}
                {...choiceA11y("radio", selected, applying)}
                accessibilityLabel={t(`theme.name.${id}`)}
                testID={`theme-${id}`}
              >
                <View
                  style={[s.swatch, { backgroundColor: ACCENTS[id].main }]}
                />
              </TouchableOpacity>
            );
          })}
        </View>
        <TouchableOpacity
          style={[
            s.button,
            current ? s.buttonQuiet : { backgroundColor: theme.main },
          ]}
          onPress={apply}
          disabled={current || applying}
          accessibilityRole="button"
          accessibilityState={{ disabled: current || applying }}
          testID="theme-apply"
        >
          <Text
            style={[s.buttonText, current && s.buttonTextQuiet]}
            maxFontSizeMultiplier={1.4}
          >
            {current ? t("theme.current") : t("theme.use", { name })}
          </Text>
        </TouchableOpacity>
        <Text style={[s.note, current && s.hidden]}>{t("theme.restart")}</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: P.canvas },
  stage: { flex: 1, minHeight: 220 },
  web: { flex: 1, backgroundColor: P.canvas },
  panel: {
    gap: 18,
    paddingTop: 8,
    paddingHorizontal: DigestSpace.screenPadX,
  },
  name: {
    ...sf.heavy,
    fontSize: 40,
    lineHeight: 46,
    letterSpacing: -1.2,
    textAlign: "center",
  },
  swatches: { flexDirection: "row", justifyContent: "space-between" },
  ring: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 3,
    borderColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
  ringOn: { borderColor: P.inkOnNight },
  swatch: { width: 38, height: 38, borderRadius: 19 },
  button: {
    minHeight: 54,
    borderRadius: 27,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  buttonQuiet: { borderWidth: 1.5, borderColor: "rgba(255,255,255,0.24)" },
  buttonText: { ...sf.bold, fontSize: 18, color: P.ink },
  buttonTextQuiet: { color: P.inkOnNight },
  note: {
    ...sf.regular,
    fontSize: 14,
    color: P.quiet,
    textAlign: "center",
  },
  hidden: { opacity: 0 },
});
