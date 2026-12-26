import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "expo-router";

/**
 * Room to leave above a sheet's header. Opened from inside a debate it slides
 * up as a sheet, below the clock. Opened from anywhere else it is the first
 * screen of the debate stack, fills the display, and must clear the clock
 * itself.
 */
export function useSheetTop(): number {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const first = (navigation.getState()?.index ?? 0) === 0;
  return first ? insets.top : 0;
}
