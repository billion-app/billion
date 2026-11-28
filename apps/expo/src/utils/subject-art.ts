/**
 * Which ready-made drawing stands in for a record without a picture.
 */
import type { VisualKey } from "@acme/validators";
import { matchVisual, VISUAL_KEYS } from "@acme/validators";

export function subjectFor(record: {
  /** The drawing the record's brief chose, when it has one. */
  visual?: string | null;
  title: string;
  description?: string | null;
  type?: string;
}): VisualKey | null {
  const chosen = VISUAL_KEYS.find((key) => key === record.visual);
  if (chosen) return chosen;
  // A case is pictured by its two parties unless its brief chose a drawing:
  // guessing from words could suggest something about a person.
  if (record.type === "court_case" || record.type === "court") return null;
  return matchVisual(record.title, record.description ?? "");
}
