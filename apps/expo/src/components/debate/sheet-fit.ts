import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/**
 * Pull a fit-to-contents form sheet's content up by the bottom safe area.
 *
 * iOS measures a custom sheet detent without the bottom safe area, then adds
 * it back below the content, so a `fitToContents` sheet always ends with a
 * home-indicator-sized band of nothing. A negative bottom margin of that size
 * makes the measured height the content's height minus the band, and the
 * sheet then ends where the content does. Give the content its own bottom
 * padding as usual; it keeps the last control clear of the home indicator.
 */
export function useFitSheetStyle() {
  const insets = useSafeAreaInsets();
  return Platform.OS === "ios" ? { marginBottom: -insets.bottom } : null;
}
