import type { Sector, TrackingVector } from "./onboarding-store";

export const DOORS = ["billion", "trillion"] as const;
export type Door = (typeof DOORS)[number];

export type StepId =
  | "doors"
  | "law"
  | "deciders"
  | "topics"
  | "alerts"
  | "ready"
  | "debateRules"
  | "debatePick";

export type Setup = "full" | "news";

const DOOR_STEPS: Record<Door, readonly StepId[]> = {
  billion: ["law", "deciders", "topics", "alerts", "ready"],
  trillion: ["debateRules", "debatePick"],
};

const NEWS_SETUP_STEPS: readonly StepId[] = [
  "deciders",
  "topics",
  "alerts",
  "ready",
];

export function onboardingSteps(
  doors: readonly Door[],
  setup: Setup,
): readonly StepId[] {
  if (setup === "news") return NEWS_SETUP_STEPS;
  return [
    "doors",
    ...DOORS.flatMap((door) => (doors.includes(door) ? DOOR_STEPS[door] : [])),
  ];
}

export interface NewsChoices {
  vectors: TrackingVector[];
  sectors: Sector[];
  instant: boolean;
  evening: boolean;
}

const DEBATE_ONLY_CHOICES: NewsChoices = {
  vectors: [],
  sectors: [],
  instant: true,
  evening: false,
};

export function newsChoices(
  doors: readonly Door[],
  answers: NewsChoices,
): NewsChoices {
  return doors.includes("billion") ? answers : DEBATE_ONLY_CHOICES;
}
