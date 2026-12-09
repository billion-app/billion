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
