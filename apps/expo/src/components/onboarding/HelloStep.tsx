/**
 * The first screen: a town, and the lines from the dome on the hill to the
 * parts of life that decisions there reach.
 */
import {
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { Town } from "./art/Town";
import { step } from "./type";

export function HelloStep() {
  const { t } = useAppTranslation();
  const { width, height } = useWindowDimensions();

  return (
    <ScrollView
      contentContainerStyle={s.page}
      showsVerticalScrollIndicator={false}
    >
      <View style={s.words}>
        <Text style={step.headline} accessibilityRole="header">
          {t("onboarding.helloTitle")}
        </Text>
        <Text style={step.dek}>{t("onboarding.helloDek")}</Text>
      </View>
      <Town width={Math.min(width, height * 0.56)} linked />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "space-evenly",
    gap: 20,
    paddingBottom: 8,
  },
  words: { paddingHorizontal: 24 },
});
