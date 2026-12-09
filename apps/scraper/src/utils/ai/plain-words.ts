/**
 * Legal and official words that readers who do not follow politics stumble on,
 * each with an everyday way to say it. The writers are told to use the plain
 * form, and generated briefs are checked for the hard one.
 */
export const PLAIN_WORDS = [
  {
    word: "claimant",
    pattern: /\bclaimants?\b/i,
    plain: "person filing a claim",
  },
  { word: "litigation", pattern: /\blitigation\b/i, plain: "lawsuits" },
  {
    word: "litigant",
    pattern: /\blitigants?\b/i,
    plain: "person in a lawsuit",
  },
  { word: "plaintiff", pattern: /\bplaintiffs?\b/i, plain: "person suing" },
  {
    word: "defendant",
    pattern: /\bdefendants?\b/i,
    plain: "person being sued or charged",
  },
  { word: "ratepayer", pattern: /\bratepayers?\b/i, plain: "utility customer" },
  {
    word: "stakeholder",
    pattern: /\bstakeholders?\b/i,
    plain: "people affected",
  },
  { word: "statutory", pattern: /\bstatutory\b/i, plain: "set by law" },
  { word: "pursuant to", pattern: /\bpursuant to\b/i, plain: "under" },
  {
    word: "notwithstanding",
    pattern: /\bnotwithstanding\b/i,
    plain: "despite",
  },
  { word: "promulgate", pattern: /\bpromulgat\w+/i, plain: "issue" },
  { word: "adjudicate", pattern: /\badjudicat\w+/i, plain: "decide" },
  {
    word: "remediation",
    pattern: /\bremediat\w+/i,
    plain: "cleanup or repair",
  },
  { word: "utilize", pattern: /\butiliz\w+/i, plain: "use" },
  { word: "prior to", pattern: /\bprior to\b/i, plain: "before" },
  { word: "commence", pattern: /\bcommenc\w+/i, plain: "start" },
  {
    word: "embeds",
    pattern: /\bembeds\b/i,
    plain: "staff placed inside",
  },
] as const;

export const EVERYDAY_WORDS_RULE = `Use everyday words and short sentences, one idea each, usually under 20 words. Swap official words for ordinary ones, including in names of groups: ${PLAIN_WORDS.map(
  ({ word, plain }) => `"${word}" becomes "${plain}"`,
).join(
  "; ",
)}. Keep the meaning exact. If only the official word is accurate, add it to "terms" with a one-sentence definition.`;
