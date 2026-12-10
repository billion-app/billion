/** Small text helpers shared by the debate screens. */

/** "Ken L." → "KL"; "Priya" → "P". */
export function initials(name: string): string {
  return name
    .replace(/\./g, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

/**
 * Words that fit `maxLines` with room left on the last line for "… more",
 * from the lines the full text laid out into. Null when it already fits.
 * `reserve` is how many characters "… more" needs, with a margin.
 */
export function clampForMore(
  laidOut: readonly string[],
  maxLines: number,
  reserve = 10,
): string | null {
  if (laidOut.length <= maxLines) return null;
  const head = laidOut.slice(0, maxLines - 1).join("");
  const last = (laidOut[maxLines - 1] ?? "").trimEnd();
  let cut = last.slice(0, Math.max(0, last.length - reserve));
  const space = cut.lastIndexOf(" ");
  if (space > 0) cut = cut.slice(0, space);
  return (head + cut).replace(/[\s,;:.…—–-]+$/u, "");
}

export type Age =
  | { unit: "now" }
  | { unit: "minutes" | "hours" | "days" | "weeks"; count: number };

/** How long ago, in the largest whole unit: "3d", "40m". */
export function ageOf(when: Date, now: Date = new Date()): Age {
  const minutes = Math.floor((now.getTime() - when.getTime()) / 60_000);
  if (minutes < 1) return { unit: "now" };
  if (minutes < 60) return { unit: "minutes", count: minutes };
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return { unit: "hours", count: hours };
  const days = Math.floor(hours / 24);
  if (days < 7) return { unit: "days", count: days };
  return { unit: "weeks", count: Math.floor(days / 7) };
}

/**
 * Sentences for a screen reader: each part ends with one full stop (or its
 * own ? ! …), runs of spaces collapse, and empty parts drop out.
 */
export function spoken(...parts: (string | null | undefined)[]): string {
  return parts
    .map((part) => (part ?? "").replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .map((part) => (/[.!?…:。！？]["”’)]?$/u.test(part) ? part : `${part}.`))
    .join(" ");
}
