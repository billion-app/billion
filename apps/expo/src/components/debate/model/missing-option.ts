/** What "Something missing? Tell Billion" sends: the list it sits under and which debate or post. */
export const MISSING_LISTS = [
  "review",
  "report",
  "mind",
  "framework",
  "side",
  "menu",
] as const;

export type MissingList = (typeof MISSING_LISTS)[number];

/** Server `message` minimum; the Send button waits for it. */
export const MIN_MISSING_CHARS = 5;
export const MAX_MISSING_CHARS = 1000;

export function canSendMissing(text: string) {
  return text.trim().length >= MIN_MISSING_CHARS;
}

export function missingOptionInput(
  list: MissingList,
  targetId: string,
  text: string,
  device: { appVersion: string; buildNumber: string | null; platform: string },
) {
  return {
    category: "content" as const,
    message: text.trim(),
    context: `missing-option:${list}:${targetId}`,
    appVersion: device.appVersion,
    buildNumber: device.buildNumber,
    platform: device.platform,
  };
}
