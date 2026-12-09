/**
 * How every writer should write for Billion's readers, and which drawing it may
 * choose. Bill briefs, court briefs and card summaries all take these rules.
 * The reasons are in `docs/reader-rules.md`.
 */
import { BRIEF_WORDS, VISUAL_KEYS, VISUAL_LIBRARY } from "@acme/validators";

import { EVERYDAY_WORDS_RULE } from "./plain-words";

export const PLAIN_START_RULE = `Start with the person or thing that changes. Never start with "This bill", "This measure", "An Act" or the official title.`;

export const READER_RULES = [
  EVERYDAY_WORDS_RULE,
  PLAIN_START_RULE,
  `The app shows one idea at a time: write one idea in each sentence, in ${BRIEF_WORDS.sentence} words or fewer. A longer sentence is two ideas, so split it. Do not join two requirements with a comma, "and" or a semicolon.`,
  "Every sentence says who acts. When you split or shorten a sentence, keep who does what to whom.",
  'Call each person, group or office by one name everywhere: pick the plainest accurate name and keep it in every field, even where the source uses an official term. Put the official term in "terms" only.',
  "Lead with the biggest change for people, not the largest number.",
  'Never spend a sentence on legal status, such as "It is a proposal only." The app shows whether a record is law.',
  "Write amounts as digits with their unit, such as 35% or $1.5 billion, in the sentence that says what they measure. The app draws them.",
  "Name a group of people in five ordinary words or fewer.",
].join("\n- ");

export const VISUAL_RULE = `"visual" picks one ready-made drawing that shows the subject of this record, or null.
${VISUAL_KEYS.map(
  (key) =>
    `  ${key} (${VISUAL_LIBRARY[key].shows}): ${VISUAL_LIBRARY[key].useWhen}`,
).join("\n")}
Choose by what the record mostly changes, never by a passing mention. Return null when no drawing fits clearly: no picture is better than a misleading one. Never choose a drawing to suggest guilt, a political side or an outcome.`;
