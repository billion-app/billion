/**
 * How the karma routes present. A native sheet must be configured where the
 * stack declares the screen, so `app/debate/_layout.tsx` spreads these:
 * `<Stack.Screen name="why" options={WHY_SHEET} />`.
 */
import type { Stack } from "expo-router";
import type { ComponentProps } from "react";

import { D } from "../kit";

type ScreenOptions = Extract<
  ComponentProps<typeof Stack.Screen>["options"],
  object
>;

/** Opens at about half height, drags to full, swipes away. */
export const WHY_SHEET = {
  presentation: "formSheet",
  sheetAllowedDetents: [0.55, 1],
  sheetGrabberVisible: true,
  sheetCornerRadius: 28,
  sheetExpandsWhenScrolledToEdge: true,
  contentStyle: { backgroundColor: D.sheet },
} satisfies ScreenOptions;

/** A full card that slides up and swipes down, like a composer. */
export const REVIEW_SHEET = {
  presentation: "modal",
  contentStyle: { backgroundColor: D.sheet },
} satisfies ScreenOptions;
