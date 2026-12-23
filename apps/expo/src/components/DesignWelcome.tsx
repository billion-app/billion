import { useEffect } from "react";
import { Alert, Platform } from "react-native";
import { useIsFocused, useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { useAppTranslation } from "~/hooks/useAppTranslation";
import { useOnboarding } from "~/hooks/useOnboarding";
import { whenSplashHidden } from "~/utils/splash-gate";

const DESIGN_WELCOME_KEY = "billion.design-welcome.v1";
let showedDesignWelcome = false;

export function DesignWelcome() {
  const focused = useIsFocused();
  const { completed } = useOnboarding();
  const router = useRouter();
  const { t } = useAppTranslation();

  useEffect(() => {
    if (Platform.OS === "web" || !focused || !completed || showedDesignWelcome)
      return;

    let active = true;
    void Promise.all([
      AsyncStorage.getItem(DESIGN_WELCOME_KEY),
      whenSplashHidden(),
    ])
      .then(([seen]) => {
        if (!active || seen !== null || showedDesignWelcome) return;

        showedDesignWelcome = true;
        Alert.alert(t("designWelcome.title"), t("designWelcome.message"), [
          { text: t("designWelcome.keepReading"), style: "cancel" },
          {
            text: t("designWelcome.sendFeedback"),
            onPress: () => router.push("/settings/feedback"),
          },
        ]);
        return AsyncStorage.setItem(DESIGN_WELCOME_KEY, "seen");
      })
      .catch(() => {
        // A storage failure must not get in the way of reading.
      });

    return () => {
      active = false;
    };
  }, [completed, focused, router, t]);

  return null;
}
