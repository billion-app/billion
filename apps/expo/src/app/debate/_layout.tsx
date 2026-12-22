import { View } from "react-native";
import { Stack } from "expo-router";

import { REVIEW_SHEET, WHY_SHEET } from "~/components/debate/karma/routes";
import { D } from "~/components/debate/kit";
import { ToastHost } from "~/components/debate/ToastHost";
import { shareSheetOptions } from "~/components/share/navigation";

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
        <Stack.Screen
          name="missing"
          options={{
            presentation: "formSheet",
            sheetAllowedDetents: [1],
            sheetGrabberVisible: true,
            sheetCornerRadius: 28,
            contentStyle: { backgroundColor: D.sheet },
          }}
        />
        <Stack.Screen name="why" options={WHY_SHEET} />
        <Stack.Screen
          name="concede"
          options={{
            presentation: "formSheet",
            sheetAllowedDetents: "fitToContents",
            sheetGrabberVisible: true,
            sheetCornerRadius: 28,
            contentStyle: { backgroundColor: D.sheet },
          }}
        />
        <Stack.Screen
          name="clash"
          options={{
            presentation: "formSheet",
            sheetAllowedDetents: "fitToContents",
            sheetGrabberVisible: true,
            sheetCornerRadius: 28,
            contentStyle: { backgroundColor: D.sheet },
          }}
        />
        <Stack.Screen name="how" options={COMPOSER} />
        <Stack.Screen
          name="minds"
          options={{
            presentation: "formSheet",
            sheetAllowedDetents: "fitToContents",
            sheetGrabberVisible: true,
            sheetCornerRadius: 28,
            contentStyle: { backgroundColor: D.sheet },
          }}
        />
        <Stack.Screen
          name="map"
          options={{
            presentation: "modal",
            contentStyle: { backgroundColor: D.sheet },
          }}
        />
        <Stack.Screen name="review" options={REVIEW_SHEET} />
        <Stack.Screen name="share" options={shareSheetOptions} />
        <Stack.Screen
          name="quote-source"
          options={{
            presentation: "formSheet",
            // Full height, so the composer behind recedes as a card instead
            // of showing a line of text sliced by the sheet's top edge.
            sheetAllowedDetents: [1],
            sheetGrabberVisible: true,
            sheetCornerRadius: 28,
            contentStyle: { backgroundColor: D.sheet },
          }}
        />
      </Stack>
      <ToastHost />
    </View>
  );
}
