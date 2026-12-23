// ThatXliner: I genuinely have no idea why both
// this file and the other one (in (tabs)) is required.
// Surely I'm not doing the provider twice... right??
import { useEffect, useRef, useState } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import * as Font from "expo-font";
import {
  DefaultTheme,
  Stack,
  ThemeProvider,
  useGlobalSearchParams,
  usePathname,
} from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { QueryClientProvider } from "@tanstack/react-query";
import { PostHogProvider } from "posthog-react-native";

import { AccentReturn } from "~/components/AccentReturn";
import { SignInRequestProvider } from "~/components/account/SignInRequest";
import { DebateHowHost } from "~/components/debate/DebateHow";
import { TrillionWelcome } from "~/components/debates/TrillionWelcome";
import { GREAT_VIBES } from "~/components/digest/staticAssets";
import { NotificationTapHandler } from "~/components/NotificationTapHandler";
import { OnboardingGate } from "~/components/onboarding/OnboardingGate";
import { PushSync } from "~/components/PushSync";
import { createRouteErrorBoundary } from "~/components/RouteErrorBoundary";
import { UpdatePrompt } from "~/components/UpdatePrompt";
import { posthog } from "~/config/posthog";
import { useLanguage } from "~/hooks/useLanguage";
import { useTheme } from "~/styles";
import { queryClient } from "~/utils/api";
import { authClient } from "~/utils/auth";
import { markSplashHidden } from "~/utils/splash-gate";

import "../styles.css";

// Last line of defence: catches render errors from any screen that doesn't
// have its own boundary. Without one, React Native aborts the process.
export const ErrorBoundary = createRouteErrorBoundary("root");

/**
 * A link that opens the app on a debate or the puzzle still has the tabs
 * under it, so Back leads somewhere.
 */
export const unstable_settings = { anchor: "(tabs)" };

// Keep splash screen visible while fonts load
void SplashScreen.preventAutoHideAsync();

/** Hide Expo Dev Client floating Tools/gear FAB — double chrome vs Settings tab. */
function hideExpoToolsFab() {
  if (!__DEV__) return;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { requireOptionalNativeModule } = require("expo-modules-core") as {
      requireOptionalNativeModule: (name: string) => {
        setPreferencesAsync?: (s: Record<string, unknown>) => Promise<void>;
      } | null;
    };
    const prefs = requireOptionalNativeModule("DevMenuPreferences");
    void prefs?.setPreferencesAsync?.({ showFloatingActionButton: false });
  } catch {
    // release builds / missing native module
  }
}
hideExpoToolsFab();

/**
 * Routes whose top edge is the cream paper surface rather than night canvas.
 *
 * The clock and battery are drawn by iOS in one colour for the whole app —
 * this build has no per-view-controller status bar appearance — so a single
 * owner has to pick it from the route. The digest is night canvas nearly
 * everywhere and wants light glyphs; the article reader is the one cream page
 * and wants dark ones. A screen that switches to a paper surface belongs here.
 */
const PAPER_ROUTES = new Set(["/article-detail"]);
// iOS rounds the moving screens during a push, exposing the navigator beneath.
const NAVIGATION_THEME = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: "#000000" },
};

function statusBarStyleFor(pathname: string): "light" | "dark" {
  return PAPER_ROUTES.has(pathname) ? "dark" : "light";
}

function PostHogAuthSync() {
  const { data: session } = authClient.useSession();
  const user = session?.user;

  useEffect(() => {
    if (user) {
      posthog.identify(user.id, {
        $set: { name: user.name },
        $set_once: { first_seen_at: new Date().toISOString() },
      });
    }
  }, [user]);
  return null;
}

// This is the main layout of the app
// It wraps your pages with the providers they need
export default function RootLayout() {
  const { language } = useLanguage();
  useEffect(() => {
    const webDocument = (
      globalThis as { document?: { documentElement: { lang: string } } }
    ).document;
    if (webDocument)
      webDocument.documentElement.lang =
        language === "zh" ? "zh-Hans" : language;
  }, [language]);
  const { theme } = useTheme();
  const pathname = usePathname();
  const params = useGlobalSearchParams();
  const previousPathname = useRef<string | undefined>(undefined);
  /**
   * Text painted before the faces register keeps the system fallback until
   * something re-renders it — which static chrome never does. Hold the tree
   * behind the splash until loading resolves so every glyph starts correct.
   */
  const [fontsReady, setFontsReady] = useState(false);

  useEffect(() => {
    if (previousPathname.current !== pathname) {
      void posthog.screen(pathname, {
        previous_screen: previousPathname.current ?? null,
        ...params,
      });
      previousPathname.current = pathname;
    }
  }, [pathname, params]);

  useEffect(() => {
    async function loadFonts() {
      try {
        // Type is the system face; only the greeting script is bundled.
        await Font.loadAsync({
          "GreatVibes-Regular": GREAT_VIBES,
          GreatVibes: GREAT_VIBES,
        });
      } catch (e) {
        // Font loading failure is non-fatal — app falls back to system fonts
        console.warn("Font loading failed:", e);
      } finally {
        // Render under the splash, then fade it. The greeting waits on
        // markSplashHidden so it does not type out behind the fade.
        setFontsReady(true);
        try {
          await SplashScreen.hideAsync();
        } catch {
          /* still release waiters */
        }
        markSplashHidden();
      }
    }
    void loadFonts();
  }, []);

  if (!fontsReady) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <PostHogProvider
        client={posthog}
        autocapture={{
          captureScreens: false,
          captureTouches: true,
          propsToCapture: ["testID"],
          maxElementsCaptured: 20,
        }}
      >
        <PostHogAuthSync />
        <GestureHandlerRootView style={{ flex: 1, backgroundColor: "#000000" }}>
          <ThemeProvider value={NAVIGATION_THEME}>
            <SignInRequestProvider>
              <Stack
                screenOptions={{
                  headerShown: false,
                  contentStyle: {
                    backgroundColor: theme.background,
                  },
                }}
              >
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="(onboarding)" />
                <Stack.Screen
                  name="proposition-detail"
                  getId={({ params }) =>
                    typeof params?.number === "string"
                      ? params.number
                      : undefined
                  }
                  options={{
                    contentStyle: { backgroundColor: "#000000" },
                  }}
                />
                <Stack.Screen
                  name="puzzle"
                  options={{ contentStyle: { backgroundColor: "#000000" } }}
                />
                <Stack.Screen
                  name="skills-check/index"
                  options={{
                    presentation: "fullScreenModal",
                    contentStyle: { backgroundColor: "#000000" },
                  }}
                />
                <Stack.Screen
                  name="skills-check/locked"
                  options={{
                    presentation: "formSheet",
                    sheetAllowedDetents: "fitToContents",
                    sheetGrabberVisible: true,
                    sheetCornerRadius: 28,
                    contentStyle: { backgroundColor: "#1C1C1E" },
                  }}
                />
                <Stack.Screen
                  name="sign-in"
                  options={{
                    presentation: "formSheet",
                    sheetAllowedDetents: "fitToContents",
                    sheetGrabberVisible: true,
                    sheetCornerRadius: 28,
                    contentStyle: { backgroundColor: "#000000" },
                  }}
                />
              </Stack>
              <DebateHowHost />
            </SignInRequestProvider>
          </ThemeProvider>
          <OnboardingGate />
          <TrillionWelcome />
          <NotificationTapHandler />
          <AccentReturn />
          <PushSync />
          {/* Absolute overlay: update banner sits above Stack without affecting tab/stack layout */}
          <UpdatePrompt />
          <StatusBar style={statusBarStyleFor(pathname)} />
        </GestureHandlerRootView>
      </PostHogProvider>
    </QueryClientProvider>
  );
}
