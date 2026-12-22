export type EntrySignificance = "major" | "minor" | "noise";

export interface EntryClass {
  significance: EntrySignificance;
  /** What happened, in reader-rules words for someone who knows no law. */
  plain: string;
}

const major = (plain: string): EntryClass => ({ significance: "major", plain });
const minor = (plain: string): EntryClass => ({ significance: "minor", plain });
const NOISE: EntryClass = {
  significance: "noise",
  plain: "The court did routine paperwork.",
};

/**
 * Court event names in the order they are tested; the first match wins, so a
 * narrow name ("Order on Motion for Extension of Time") sits above the broad
 * one it would otherwise fall into ("Order on Motion"). Courts name their own
 * events, which is why these are patterns and not a list of exact names.
 *
 * CM/ECF names a request by what it asks for: a motion to dismiss is filed as
 * "Dismiss", and the ruling on it as "Order on Motion to Dismiss".
 */
const ENTRY_TYPES: readonly (readonly [RegExp, EntryClass])[] = [
  // Clerk bookkeeping and lawyer housekeeping.
  [/^util\b|^auto docketing|^\d+ - /, NOISE],
  [/\b(set|reset|terminate)\b.*\b(deadlines?|hearings?|motions?)\b/, NOISE],
  [/terminate (civil )?case|terminate merged defendant/, NOISE],
  [/(notice|entry|waiver|withdrawal) of (attorney )?appearance/, NOISE],
  [/attorney appearance|pro hac vice|withdraw as attorney|counsel/, NOISE],
  [
    /summons|certificate|proof of service|service by mail|waiver of service/,
    NOISE,
  ],
  [/\bmail|receipt|filing fee|cover sheet/, NOISE],
  [/change of address|pro se portal|disclosure statement|interested/, NOISE],
  [
    /case assigned|reassign|referring case|referral judge|magistrate judge/,
    NOISE,
  ],
  [/add and terminate judges|case association|mdl member case/, NOISE],
  [/transcript|interpreter|courtroom decorum|remark|notice to counsel/, NOISE],
  [/proposed (order|summons)|manual filing|lodgment/, NOISE],
  [/^appear|add and terminate|digital audio|docket annotation/, NOISE],
  [/assignment|calendar entry|^cja\b|(return|notice) of service/, NOISE],

  // Requests for an urgent or early pause.
  [
    /order on .*(tro\b|temporary restraining)/,
    major(
      "The judge decided whether to pause the challenged action for a short time.",
    ),
  ],
  [
    /order on .*preliminary injunction/,
    major(
      "The judge decided whether to pause the challenged action while the case goes on.",
    ),
  ],
  [
    /^(emergency )?motion for .*(\btro\b|temporary restraining|preliminary injunction)/,
    major("One side asked the judge to pause the challenged action."),
  ],
  // Courts use these bare names for both the request and the order.
  [
    /\btro\b|temporary restraining|preliminary injunction/,
    major(
      "The court recorded a step on a request to pause the challenged action.",
    ),
  ],

  // Rulings that can end or reshape the case.
  [
    /order on .*dismiss/,
    major("The judge decided whether to end the case early."),
  ],
  [
    /order (of dismissal|dismissing case)|case termination|dispositive/,
    major("The court ended the case."),
  ],
  [
    /voluntary dismissal|stipulation of dismissal/,
    major("The side that sued dropped the case."),
  ],
  [
    /order on .*summary judgment/,
    major("The judge decided whether the case can end without a trial."),
  ],
  [
    /order on .*stay/,
    major("The judge decided whether to put the case or a ruling on hold."),
  ],
  [/verdict/, major("The trial ended with a verdict.")],
  [
    /^notice of appeal|^appeal\b/,
    major("One side asked a higher court to review a decision."),
  ],
  [
    /mandate/,
    major("The appeals court sent its final decision to the lower court."),
  ],
  [/opinion/, major("The court explained a decision in writing.")],
  [/judgment returned/, NOISE],
  [
    /^summary judgment/,
    minor("One side asked the judge to decide the case without a trial."),
  ],
  [
    /^default judgment/,
    minor("One side asked to win because the other side did not respond."),
  ],
  [/judgment/, major("The court gave its final decision.")],

  // How a case starts.
  [/^answer\b/, minor("The side being sued answered the lawsuit.")],
  [
    /amended complaint/,
    minor("The side that sued filed a changed version of the lawsuit."),
  ],
  [/^complaint/, major("Someone filed the lawsuit.")],
  [
    /^petition for writ of habeas corpus/,
    major("A person being held asked the court to order their release."),
  ],
  [
    /notice of removal/,
    major("The case moved from a state court to this federal court."),
  ],
  [
    /^(sealed |superseding )?indictment|^information\b/,
    major("Prosecutors filed criminal charges. Charges are claims, not proof."),
  ],
  [
    /plea/,
    minor("The person charged and prosecutors took a step toward a plea."),
  ],
  [/sentenc/, minor("The court took a step toward deciding a punishment.")],

  // Rulings on routine requests, above the broad "order on motion".
  [
    /order on .*(extension|extend|continue)/,
    minor("The judge decided whether to give one side more time."),
  ],
  [/order on /, minor("The judge ruled on a request from one side.")],
  [/order to show cause/, minor("The judge told one side to explain itself.")],
  [
    /scheduling|briefing order/,
    minor("The court set dates for the next steps."),
  ],
  [/order/, minor("The court issued an order.")],
  [/ruling/, minor("The court issued a ruling.")],

  // Requests and arguments.
  [/^dismiss/, minor("One side asked the judge to end the case early.")],
  [
    /^stay\b/,
    minor("One side asked the judge to put the case or a ruling on hold."),
  ],
  [
    /extension of time|extend|^continue/,
    minor("One side asked for more time."),
  ],
  [/^reply/, minor("One side answered the other side's arguments.")],
  [
    /opposition/,
    minor("One side told the judge why a request should be denied."),
  ],
  [/^response/, minor("One side responded to a request or an order.")],
  [
    /status report/,
    minor("The two sides told the judge where the case stands."),
  ],
  [
    /hearing|conference|arraignment|initial appearance/,
    minor("The court set or held a hearing."),
  ],
  [
    /declaration|affidavit/,
    minor("Someone gave the court a sworn written statement."),
  ],
  [/stipulation/, minor("Both sides told the judge they agree on something.")],
  [
    /report and recommendation|findings and recommendation/,
    minor("A magistrate judge advised the judge how to rule."),
  ],
  [/sealed/, minor("A document was filed that the public cannot read.")],
  [
    /forma pauperis/,
    minor("A person asked to file without paying court fees."),
  ],
  [
    /^(miscellaneous relief|leave to file|compel|in limine|amend|reconsideration|expedite)/,
    minor("One side asked the judge for something."),
  ],
];

/**
 * How long a notice is kept for a case nobody watches. A watched case keeps
 * every stored notice. The feeds carry about 70,000 items a day, mostly minor,
 * so the windows are what keeps the table to a few hundred thousand rows.
 */
export const ENTRY_RETENTION_DAYS: Record<EntrySignificance, number> = {
  major: 30,
  minor: 3,
  // Never stored: it would never be shown.
  noise: 0,
};

const RANK: Record<EntrySignificance, number> = {
  major: 0,
  minor: 1,
  noise: 2,
};

/** Courts decorate event names: ".Order", "~Util - Set Deadlines", "- Order". */
function eventName(entryType: string): string {
  return entryType
    .toLowerCase()
    .replace(/^[^a-z0-9]+/, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** An event no pattern knows is kept and shown under the court's own name. */
export function classifyEntryType(entryType: string): EntryClass {
  const name = eventName(entryType);
  for (const [pattern, entryClass] of ENTRY_TYPES) {
    if (pattern.test(name)) return entryClass;
  }
  return { significance: "minor", plain: entryType.trim() };
}

/** Most significant first; ties keep the court's own name order. */
export function bySignificance(left: string, right: string): number {
  return (
    RANK[classifyEntryType(left).significance] -
      RANK[classifyEntryType(right).significance] || left.localeCompare(right)
  );
}

export const ENTRY_CLASSES: readonly EntryClass[] = [
  ...new Set(ENTRY_TYPES.map(([, entryClass]) => entryClass)),
];
