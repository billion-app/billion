import type { ComponentType } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import { requireNativeView, requireOptionalNativeModule } from "expo";

export interface PlaceMapProps {
  /** Areas to shade, each a ring of [longitude, latitude]. */
  rings: readonly (readonly (readonly [number, number])[])[];
  /** How many of the first rings the camera frames. */
  framed: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Null on Android, web and builds made before this module: callers draw their
 * own map there.
 */
export const PlaceMap: ComponentType<PlaceMapProps> | null =
  requireOptionalNativeModule("PlaceMap")
    ? requireNativeView<PlaceMapProps>("PlaceMap")
    : null;
