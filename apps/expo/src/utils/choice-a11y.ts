/**
 * How a pickable control describes itself to assistive technology.
 *
 * iOS has no checkbox or radio trait, and controls given those roles did not
 * appear in the simulator's accessibility tree. There they are buttons that
 * are "selected". Android and the web keep their own roles.
 */
import { Platform } from "react-native";

export function choiceA11y(
  kind: "checkbox" | "radio",
  checked: boolean,
  disabled?: boolean,
) {
  return Platform.OS === "ios"
    ? {
        accessibilityRole: "button" as const,
        accessibilityState: { selected: checked, disabled },
      }
    : {
        accessibilityRole: kind,
        accessibilityState: { checked, disabled },
        "aria-checked": checked,
      };
}
