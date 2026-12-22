import { Stack } from "expo-router";

import { DigestPalette } from "~/styles";

export default function OnboardingLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: DigestPalette.canvas },
      }}
    >
      {/* The gate is `welcome`, not `index`: an index route in this group would
          claim "/" alongside the dashboard and make that path ambiguous. */}
      <Stack.Screen name="welcome" options={{ gestureEnabled: false }} />
      <Stack.Screen name="offer" options={{ gestureEnabled: false }} />
    </Stack>
  );
}
