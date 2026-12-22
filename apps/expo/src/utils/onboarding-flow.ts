/**
 * Which onboarding screens a reader sees, and the news choices that come out.
 * Pure, so the two doors can be tested without a device.
 */
import type { Door, Sector, TrackingVector } from "./onboarding-store";

export type StepId =
  | "doors"
  | "law"
  | "deciders"
  | "topics"
  | "alerts"
  | "ready"
  | "debateRules"
  | "debatePick";

/**
 * "full" is first launch. "short" is for a reader who came in through a shared
 * link and then asked for the news: no doors, no lesson.
 */
export type Setup = "full" | "short";

const DOOR_STEPS: Record<Door, readonly StepId[]> = {
  billion: ["law", "deciders", "topics", "alerts", "ready"],
  trillion: ["debateRules", "debatePick"],
};

const SHORT_STEPS: readonly StepId[] = [
  "deciders",
  "topics",
  "alerts",
  "ready",
];

export function onboardingSteps(
  doors: readonly Door[],
  setup: Setup,
): readonly StepId[] {
  if (setup === "short") return SHORT_STEPS;
  // In the table's order, not the order they were tapped: news comes first.
  return [
    "doors",
    ...(["billion", "trillion"] as const).flatMap((door) =>
      doors.includes(door) ? DOOR_STEPS[door] : [],
    ),
  ];
}

export interface NewsChoices {
  vectors: TrackingVector[];
  sectors: Sector[];
  /** An alert when something the reader follows moves. */
  instant: boolean;
  /** The evening summary. */
  evening: boolean;
}

/**
 * A reader who only came to argue was never asked about news: alerts for
 * what they later choose to follow stay on, and no daily summary is sent.
 */
const NO_NEWS: NewsChoices = {
  vectors: [],
  sectors: [],
  instant: true,
  evening: false,
};

export function newsChoices(
  doors: readonly Door[],
  answers: NewsChoices,
): NewsChoices {
  return doors.includes("billion") ? answers : NO_NEWS;
}
