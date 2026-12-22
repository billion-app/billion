import AsyncStorage from "@react-native-async-storage/async-storage";

export type WelcomeStage = "intro" | "spotlight" | "done";

const KEY = "billion.trillion-welcome.v1";

export function welcomeStage(
  stored: string | null,
  onboardedAtLaunch: boolean,
): WelcomeStage {
  if (stored === "intro" || stored === "spotlight") return stored;
  return stored === null && onboardedAtLaunch ? "intro" : "done";
}

export async function loadWelcomeStage(
  onboardedAtLaunch: boolean,
): Promise<WelcomeStage> {
  try {
    const stored = await AsyncStorage.getItem(KEY);
    const stage = welcomeStage(stored, onboardedAtLaunch);
    if (stored !== stage) await AsyncStorage.setItem(KEY, stage);
    return stage;
  } catch {
    // A storage failure must not get in the way of reading.
    return "done";
  }
}

export async function saveWelcomeStage(stage: WelcomeStage): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, stage);
  } catch {
    /* seeing the welcome again is better than interrupting with an error */
  }
}
