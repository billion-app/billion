import { View } from "react-native";
import { Stack } from "expo-router";

import { REVIEW_SHEET, WHY_SHEET } from "~/components/debate/karma/routes";
import { D } from "~/components/debate/kit";
import { ToastHost } from "~/components/debate/ToastHost";

/** Composers open with the system spring and swipe away (native modals). */
const COMPOSER = {
  presentation: "modal",
  contentStyle: { backgroundColor: D.sheet },
} as const;

export default function DebateLayout() {
  return (
    <View style={{ flex: 1, backgroundColor: D.bg }}>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: D.bg },
        }}
      >
        <Stack.Screen name="compose" options={COMPOSER} />
        <Stack.Screen name="mind" options={COMPOSER} />
        <Stack.Screen
          name="menu"
          options={{
            presentation: "formSheet",
            sheetAllowedDetents: "fitToContents",
            sheetGrabberVisible: true,
            sheetCornerRadius: 28,
            contentStyle: { backgroundColor: D.card },
          }}
        />
        <Stack.Screen name="why" options={WHY_SHEET} />
        <Stack.Screen name="review" options={REVIEW_SHEET} />
      </Stack>
      <ToastHost />
    </View>
  );
}
