import { useState } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";

import { Text } from "~/components/Themed";
import { Icon, ScreenShell } from "~/components/ui";
import { useAppTranslation } from "~/hooks/useAppTranslation";
import { DigestHair, DigestPalette as P, sf } from "~/styles";
import { choiceA11y } from "~/utils/choice-a11y";
import { getStartScreen, setStartScreen } from "~/utils/start-screen";

const OPTIONS = [
  { id: "billion", name: "Billion", about: "startup.billion" },
  { id: "trillion", name: "Trillion", about: "startup.trillion" },
] as const;

export default function StartupScreen() {
  const { t } = useAppTranslation();
  const [chosen, setChosen] = useState(getStartScreen);

  return (
    <ScreenShell title={t("startup.title")}>
      <View accessibilityRole="radiogroup">
        {OPTIONS.map((option, i) => (
          <TouchableOpacity
            key={option.id}
            style={[s.row, i > 0 && s.divided]}
            onPress={() => {
              setStartScreen(option.id);
              setChosen(option.id);
            }}
            {...choiceA11y("radio", option.id === chosen)}
            accessibilityLabel={`${option.name}. ${t(option.about)}`}
            testID={`startup-${option.id}`}
          >
            <View style={{ flex: 1 }}>
              <Text style={s.name}>{option.name}</Text>
              <Text style={s.about}>{t(option.about)}</Text>
            </View>
            {option.id === chosen ? (
              <Icon name="check" size={22} color={P.spark} />
            ) : null}
          </TouchableOpacity>
        ))}
      </View>
    </ScreenShell>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 18,
  },
  divided: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: DigestHair.cardBorder,
  },
  name: { ...sf.heavy, fontSize: 22, color: P.inkOnNight },
  about: { ...sf.regular, fontSize: 15, color: P.quiet, marginTop: 4 },
});
