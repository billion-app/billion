import type { CourtTimelineEntry } from "@acme/validators";

import type { CourtFeedItem } from "./federal-courts-feed.js";

export type EntrySignificance = "major" | "minor" | "noise";

export type CaseEffect = NonNullable<CourtTimelineEntry["caseEffect"]>;

export interface EntryClass {
  significance: EntrySignificance;
  /** What happened, in reader-rules words for someone who knows no law. */
  plain: string;
  /** The step ends or reopens the whole case; the newest one decides. */
  caseEffect?: CaseEffect;
}

const major = (plain: string): EntryClass => ({ significance: "major", plain });
const closing = (plain: string): EntryClass => ({
  significance: "major",
  plain,
  caseEffect: "closes",
});
const reopening = (plain: string): EntryClass => ({
  significance: "major",
  plain,
  caseEffect: "reopens",
});
const minor = (plain: string): EntryClass => ({ significance: "minor", plain });
const NOISE: EntryClass = {
  significance: "noise",
  plain: "The court did routine paperwork.",
};

/**
 * Clerk and lawyer housekeeping that stays out even when its name says "order"
 * or "judgment": a transcript order is a purchase, and an order admitting an
 * out-of-state lawyer changes nothing a reader follows.
 */
const HOUSEKEEPING: readonly RegExp[] = [
  /^(util [-_] )?(\d+ )?(set|reset|clear|terminate|add and terminate)\b.*\b(deadlines?|hearings?|motions?|flags|judges|attorneys|parties)\b/,
  /pro hac vice|withdraw(al)? (as|of) (attorney|counsel)|enroll as counsel/,
  /transcript|courtroom decorum|interested persons order/,
  /^(order )?referr\w* (case |motion )?to (us |u\.s\. )?magistrate(?!.*settle)/,
  /^(order receipt|mail order)|^proposed (order(?! to show cause)|summons)\b|^cja\b/,
  /judgment returned/,
  /terminated (attorney|defendant)/,
];

/**
 * A name with one of these words records an outcome, so HOUSEKEEPING never
 * drops it: "Order Dismissing Case and Directing Clerk to Prepare Transcript"
 * ends the case.
 */
const OUTCOME_WORDS =
  /\b(dismiss\w*|verdicts?|reopen\w*)\b|\bcase (terminated|closed)\b|\bterminated for\b/;

/**
 * A name with one of these words can record a decision, so the broad patterns
 * in CLERK_NOISE never drop it. The feeds reach back about 20 hours and a
 * dropped notice is never seen again; a stored one costs a row.
 */
const DECISION_WORDS =
  /\b(orders?|judgments?|verdicts?|rulings?|opinions?|petitions?|stay(ed)?|pleas?|sentenc\w*|dismiss\w*|recommendations?|terminated|closed|reopen\w*)\b/;

const CLERK_NOISE: readonly RegExp[] = [
  /^util\b|^auto docketing|^common prompts/,
  /^terminate (civil )?case|terminate merged defendant/,
  /(notice|entry|waiver|withdrawal) of (attorney )?appearance/,
  /attorney appearance|withdraw as attorney/,
  /(notice|certificate) (of|to|by) .*counsel|^(appoint|appointment of) counsel/,
  /summons|certificate(?! of appealability)|proof of service|service by mail|waiver of service/,
  /\bmail|receipt|filing fee|cover sheet/,
  /change of address|pro se portal|disclosure statement|interested/,
  /case assigned|reassign|referring case|referral judge/,
  /consent\w*\b.*magistrate|availability .*magistrate|magistrate judge (notice of )?availability|(assignment|reference|referred) to (a |us |u\.s\. )?magistrate/,
  /add and terminate judges|case association|mdl member case/,
  /interpreter|remark|notice to counsel/,
  /manual filing|lodgment/,
  /^appear|add and terminate|digital audio|docket annotation/,
  /assignment|calendar entry|(return|notice) of service/,
];

// Steps that more than one rule names, or that a case's context rewrites.
const DRAFT = minor("One side sent the judge a draft to consider.");
const ENDED = closing("The court ended the case.");
const DROPPED = closing("The side that sued dropped the case.");
/** The name says the whole case was dropped, so no context makes it partial. */
const DROPPED_WHOLE = closing("The side that sued dropped the case.");
const FINAL = closing("The court gave its final decision.");
const REOPENED = reopening("The court reopened the case.");
const PART_REOPENED = major("The court brought part of the case back.");
const SOME_DROPPED = major(
  "Some claims or parties were dropped from the case.",
);
const DROPPED_SOME_OR_ALL = major(
  "The side that sued dropped some or all of the case.",
);
const DISMISSED_SOME_OR_ALL = major(
  "The court dismissed some or all of the case.",
);
const DISMISSED_PART = major("The court dismissed part of the case.");
const ONE_PERSON_CLOSED = major(
  "The court closed one person's part of the case.",
);
const SENT_TO_AGENCY = major(
  "The court sent the matter back to the government agency.",
);

/**
 * How a case's context rewrites a step the name alone reads as ending it. An
 * MDL docket receives every member case's dismissal, so none ends the group.
 * With several parties, an unspecified voluntary dismissal may drop only some
 * of them, and a criminal judgment decides one defendant.
 */
const MEMBER_DISMISSED = minor("One of the cases grouped here was dismissed.");
const MEMBER_REOPENED = minor("One of the cases grouped here was reopened.");
const IN_GROUPED_DOCKET: ReadonlyMap<EntryClass, EntryClass> = new Map([
  ...[
    ENDED,
    DROPPED,
    DROPPED_WHOLE,
    SOME_DROPPED,
    DROPPED_SOME_OR_ALL,
    DISMISSED_SOME_OR_ALL,
    DISMISSED_PART,
  ].map((step) => [step, MEMBER_DISMISSED] as const),
  [FINAL, minor("The court decided one of the cases grouped here.")],
  ...[REOPENED, PART_REOPENED].map((step) => [step, MEMBER_REOPENED] as const),
]);
const WITH_SEVERAL_PARTIES: Record<
  Exclude<CaseContext["docket"], "grouped">,
  ReadonlyMap<EntryClass, EntryClass>
> = {
  civil: new Map([[DROPPED, SOME_DROPPED]]),
  criminal: new Map([
    [
      FINAL,
      major("The court sentenced or decided one person's part of the case."),
    ],
    [ENDED, ONE_PERSON_CLOSED],
    [REOPENED, major("The court reopened one person's part of the case.")],
  ]),
  // An appeals court ends an appeal as a whole.
  appeal: new Map(),
};

const UNDOES_ENDING = String.raw`(?!.*\b(and dismissing|hearing)\b)((clerk'?s )?order )?(vacating|granting\b.*\bmotion (to|for) (vacate|set aside))\b.*\b(dismiss\w*|judgment)\b`;

/**
 * Court event names in the order they are tested; the first match wins, so a
 * narrow name ("Order on Motion for Extension of Time") sits above the broad
 * one it would otherwise fall into ("Order on Motion"). Courts name their own
 * events, which is why these are patterns and not a list of exact names.
 *
 * CM/ECF names a request by what it asks for: a motion to dismiss is filed as
 * "Dismiss", and the ruling on it as "Order on Motion to Dismiss". So a name
 * that mentions an outcome is a request unless it reads as the court's entry,
 * and a label never states an outcome the name does not.
 */
const ENTRY_TYPES: readonly (readonly [RegExp, EntryClass])[] = [
  // A notice that a filing broke a rule names the filing it faults.
  [/deficien|rejection of/, minor("The court told the filer to fix a filing.")],
  [
    /^proposed order to show cause with emergency relief/,
    major("One side asked the judge for urgent help."),
  ],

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

  // Rulings on requests.
  [
    /order on .*(extension|extend|continue)/,
    minor("The judge decided whether to give one side more time."),
  ],
  [
    /order on .*\b(vacate|set aside|reconsider\w*|alter|amend)\b.*\b(dismiss\w*|judgment)/,
    major("The judge decided whether to change an earlier decision."),
  ],
  [
    /order on .*dismiss\w* (indictment|information)/,
    major("The judge decided whether to drop some or all of the charges."),
  ],
  [
    /order on .*dismiss\w* (party|parties|counts?|claims?|defendants?)/,
    major("The judge decided whether to drop part of the case."),
  ],
  [
    /order on .*dismiss/,
    major("The judge decided whether to end the case early."),
  ],
  [
    /order on .*remand\b.*agency/,
    major(
      "The judge decided whether to send the case back to the government agency.",
    ),
  ],
  [
    /order on .*remand\b.*state/,
    major("The judge decided whether to send the case back to a state court."),
  ],
  [
    /order on .*remand/,
    major(
      "The judge decided whether to send the case back to another court or agency.",
    ),
  ],
  [/order on .*reopen/, major("The judge decided whether to reopen the case.")],
  [
    /order on .*partial summary judgment/,
    major(
      "The judge decided whether part of the case can end without a trial.",
    ),
  ],
  [
    /order on .*(summary judgment|judgment on the pleadings)/,
    major("The judge decided whether the case can end without a trial."),
  ],
  [
    /order on .*default judgment/,
    major(
      "The judge decided whether one side wins because the other did not respond.",
    ),
  ],
  [
    /order on .*stay/,
    major("The judge decided whether to put the case or a ruling on hold."),
  ],
  [
    /order on .*acquittal/,
    major("The judge decided whether to find the person not guilty."),
  ],
  [
    /order on .*habeas corpus(?! ad)/,
    major("The judge decided whether to order a person's release."),
  ],
  [
    /order (on|adopting|accepting|rejecting|regarding) .*recommendation/,
    minor("The judge decided whether to follow a magistrate judge's advice."),
  ],
  [/^order on /, minor("The judge ruled on a request from one side.")],

  // Filings that argue about an outcome without being one.
  [/^reply/, minor("One side answered the other side's arguments.")],
  [
    /opposition/,
    minor("One side told the judge why a request should be denied."),
  ],
  [/^response/, minor("One side responded to a request or an order.")],
  [
    /^(appeal|objection)s?\b.*\bmag(istrate|\.)/,
    minor("One side asked the judge to overrule a magistrate judge."),
  ],
  [/^objection/, minor("One side objected to a filing or a decision.")],
  [/^notice of intent/, minor("One side told the court what it plans to do.")],
  // Requests, drafts, appeals and advice can name the ending they are about,
  // so they sit above every rule that reads an ending.
  [
    /^(?!order).*\bmotion (for|to)\b.*\b(vacate|set aside|reconsider\w*|alter|amend)\b.*\b(dismiss\w*|judgment)/,
    minor("One side asked the judge to change a decision."),
  ],
  [
    /^(?!order).*\b(motion|request) (for|to)\b.*voluntar\w* dismiss/,
    minor("The side that sued asked the judge to let it drop the case."),
  ],
  [
    /^(?!order).*\bmotion (for|to)\b.*dismiss/,
    minor("One side asked the judge to end the case early."),
  ],
  [/^(?!order)(?=.*\bproposed\b).*dismiss/, DRAFT],
  [
    /^notice of appeal|^appeal (to|of|from)\b/,
    major("One side asked a higher court to review a decision."),
  ],
  [
    /^(magistrate judge'?s? )?(report|findings) (and|&) recommendation.*dismiss/,
    minor("A magistrate judge advised the judge how to rule."),
  ],
  // Undoing an ending. An order that also dismisses ends the case again, and
  // one that vacates a hearing about a dismissal undoes nothing.
  [
    new RegExp(
      String.raw`^(?=.*(\bas to\b|\bin part\b|\bpart(y|ies)\b|\bcounts?\b|\bdefendants?\b))${UNDOES_ENDING}`,
    ),
    PART_REOPENED,
  ],
  [
    new RegExp(
      String.raw`^${UNDOES_ENDING}|\b(judgment|dismissal) (is )?vacated\b`,
    ),
    REOPENED,
  ],
  [
    /dismissal of appeal|dismissing appeal/,
    major("The appeals court ended the appeal."),
  ],
  [
    /^(clerk'?s )?order dismissing\b.*(\bcase\b.*\bpart(y|ies)\b|indictment)/,
    DISMISSED_SOME_OR_ALL,
  ],
  [
    /^dismissal of (party|parties|counts?)|^(clerk'?s )?(order (of )?)?(dismissing|dismissed|dismissal of)\b.*(\bas to\b|\bcounts?\b|\bpart(y|ies)\b|(?<!all )\bdefendants?\b)|^order dismissing claims?\b/,
    DISMISSED_PART,
  ],
  [/voluntary dismissal.*party\/case/, DROPPED_SOME_OR_ALL],
  [
    /(voluntary dismissal|stipulation of dismissal).*(\bpart(y|ies)\b|party\(\w+\)|not entire|\bas to\b|\bcertain\b|\bcounts?\b|(?<!all )\b(claims?|defendants?)\b)|^partial (stipulation of )?dismissal/,
    SOME_DROPPED,
  ],
  [/terminat\w* as to\b/, ONE_PERSON_CLOSED],
  [
    /administrativ\w* (case )?(clos\w*|terminat\w*)/,
    major("The court closed the case for now."),
  ],
  [
    /^(?!.*proposed).*((?<!non-)dispositive (clerk )?order|order (of dismissal|dismissing (pro se |the )?case)|^dismissing case|and dismissing (the )?case|dismiss\w* on settlement|case termination|^dismissal (order|- case|\(60-day\))|^closed dismissed|^(civil |criminal )?case (terminated|closed)\b|^order terminating (the )?case\b(?! management))/,
    ENDED,
  ],
  [/order reopening case|case reopened/, REOPENED],
  [
    /^(motion (to |for )?)?reopen(\/reinstate)? case/,
    minor("One side asked the judge to reopen the case."),
  ],
  [
    /(voluntary dismissal|stipulation of dismissal)\b.*((entire|whole) (case|action)|case\/action|of (a |the )?(case|action)\b)/,
    DROPPED_WHOLE,
  ],
  [/voluntary dismissal|stipulation of dismissal/, DROPPED],
  [
    /^(?!.*proposed)stipulation and order/,
    minor("The judge approved something both sides agreed on."),
  ],
  [/stipulation/, minor("Both sides told the judge they agree on something.")],
  [/^(?!order).*\bproposed\b/, DRAFT],
  // Courts use these bare names for both the request and the order.
  [
    /^(?!.*hearing).*(\btro\b|temporary restraining|preliminary injunction)/,
    major(
      "The court recorded a step on a request to pause the challenged action.",
    ),
  ],

  // Rulings that can end or reshape the case.
  [
    /^(?!(alter|amend|correct|set aside|vacate)\b).*verdict/,
    major("The trial ended with a verdict."),
  ],
  [
    /recall\w* (the )?mandate/,
    minor("One side asked the appeals court to take back its final decision."),
  ],
  [
    /mandate stayed|stay\w* (of )?(the )?mandate/,
    minor("The appeals court held back its final decision for now."),
  ],
  [
    /^(certified copy of )?(usca )?(judgment\/)?mandate\b|judgment\/mandate(?!\))|mandate of usca/,
    major("The appeals court sent its final decision to the lower court."),
  ],
  [
    /^appeal (order|opinion|judgment)|^usca (opinion|judgment)|^usca order (and judgment|\/mandate)|^(order\/)?judgment (from|of) usca|^judgment of affirmance/,
    major("The appeals court made a decision."),
  ],
  [/^usca order/, minor("The appeals court issued an order.")],
  [/^appeal brief/, minor("One side filed its written arguments.")],
  [
    /^appeal\b.*forma pauperis/,
    minor("A person asked to appeal without paying court fees."),
  ],
  [/^appeal\b/, minor("The court recorded a step in an appeal.")],
  [/opinion/, major("The court explained a decision in writing.")],
  [
    /^(order (of remand|remanding)|case remanded|remand order)\b.*agency/,
    SENT_TO_AGENCY,
  ],
  [
    /^(order (of remand|remanding)|case remanded|remand order)\b.*state/,
    major("The court sent the case back to a state court."),
  ],
  [
    /^(order (of remand|remanding)|case remanded|remand order)\b/,
    major("The court sent the case back to another court or agency."),
  ],
  [
    /^(motion (to |for )?)?remand\b(?!.*letter)/,
    minor("One side asked the judge to send the case back."),
  ],
  [
    /^(partial )?summary judgment/,
    minor(
      "One side asked the judge to decide all or part of the case without a trial.",
    ),
  ],
  [
    /^default judgment\W+by the (court|clerk)/,
    minor("The court ruled for one side because the other did not respond."),
  ],
  [
    /^((request|application|motion) for (entry of )?)?default judgment/,
    minor("One side asked to win because the other side did not respond."),
  ],
  [
    /^judgment (on the pleadings|as a matter of law|nov\b|notwithstanding)/,
    minor("One side asked the judge to rule for it now."),
  ],
  [
    /^(alter|amend|correct|set aside|vacate)\b.*(judgment|verdict)/,
    minor("One side asked the judge to change a decision."),
  ],
  [
    /^enforce\b.*judgment/,
    minor("One side asked the judge to enforce a decision."),
  ],
  [
    /^(judgment of )?acquittal/,
    minor("One side asked the judge to find the person not guilty."),
  ],
  [
    /^judgment under rule 54/,
    minor("One side asked for a final decision on part of the case."),
  ],
  [
    /^judgment debtor/,
    minor("The winning side took a step to collect what it is owed."),
  ],
  // A judgment that decides less than the case.
  [
    /^partial (final )?judgment|^judgment\W+partial/,
    major("The court decided part of the case."),
  ],
  [
    /^(clerk'?s )?judgment\b.*\bfees?\b/,
    minor("The court decided what one side pays for the other's lawyers."),
  ],
  [
    /judgment of forfeiture|forfeiture judgment/,
    major("The court ruled that the government can keep the property."),
  ],
  // Courts file a Social Security remand under this name: sentences four and
  // six of 42 U.S.C. 405(g) are the two ways to send a claim back.
  [/judgment\b.*\bsentence (four|4|six|6)\b/, SENT_TO_AGENCY],
  [
    /^((amended|clerk'?s|closed|consent|final|revocation) )?(order ?(and|\/) ?|entry of )?judgment\b(?!.*\berror\b)/,
    FINAL,
  ],
  // Any other name that mentions a judgment falls through to its own words.

  // How a case starts.
  [/^answer\b/, minor("The side being sued answered the lawsuit.")],
  [
    /amended complaint|complaint\W+amended/,
    minor("The side that sued filed a changed version of the lawsuit."),
  ],
  [/^complaint/, major("Someone filed the lawsuit.")],
  [
    /\b12c\b|petition\b.*\b(warrant|summons)\b/,
    major(
      "A probation officer told the judge a person may have broken release rules.",
    ),
  ],
  [
    /petition\b.*\b(offender|supervis\w*)\b/,
    major(
      "A probation officer asked the judge to act on a person's release rules.",
    ),
  ],
  [
    /^(?!order).*petition\b.*habeas corpus(?! ad)/,
    major("A person being held asked the court to order their release."),
  ],
  [
    /notice of removal/,
    major("The case moved from a state court to this federal court."),
  ],
  [
    /^(sealed |superseding )?indictment|^information\b(?! sheet)/,
    major("Prosecutors filed criminal charges. Charges are claims, not proof."),
  ],
  [
    /^(motion (to|for) )?(reduc\w*|modif\w*|vacate|correct|set aside)\b.*sentence/,
    minor("One side asked the judge to change a punishment."),
  ],
  [
    /\bpleas?\b/,
    minor("The person charged and prosecutors took a step toward a plea."),
  ],
  [
    /^sentencing held/,
    minor("The court held the hearing to decide a punishment."),
  ],
  [/sentenc/, minor("The court took a step toward deciding a punishment.")],

  // Other orders, above the broad "order".
  [/case stayed/, minor("The court marked the case as on hold.")],
  [/reassign/, minor("The case moved to a different judge or court.")],
  [
    /^(motion )?(for|requesting) order|^protective order/,
    minor("One side asked the judge for an order."),
  ],
  [/order to show cause/, minor("The judge told one side to explain itself.")],
  [
    /scheduling|briefing order/,
    minor("The court set dates for the next steps."),
  ],
  [
    /(report|findings) (and|&) recommendation/,
    minor("A magistrate judge advised the judge how to rule."),
  ],
  [/order/, minor("The court issued an order.")],
  [/ruling/, minor("The court issued a ruling.")],

  // Requests and arguments.
  [/^dismiss\b/, minor("One side asked the judge to end the case early.")],
  [
    /^stay\b/,
    minor("One side asked the judge to put the case or a ruling on hold."),
  ],
  [
    /(?<!not for )extension of time|extend|^continue/,
    minor("One side asked for more time."),
  ],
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

/**
 * Courts decorate event names: ".Order", "~Util - Set Deadlines", "- Order",
 * and in some courts a menu number, "2 - Minute Order".
 */
function eventName(entryType: string): string {
  return entryType
    .toLowerCase()
    .replace(/^[^a-z0-9]+/, "")
    .replace(/^\d+ ?- ?/, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * What a case's number and notices say about whose step an event can be. The
 * feed carries only an event's name, so "Notice of Voluntary Dismissal" on a
 * case against many defendants may drop one of them, and a judgment in a
 * criminal case with several defendants decides one of them.
 */
export interface CaseContext {
  /**
   * `grouped` is a multidistrict litigation (MDL) docket ("-md-", "-mn-",
   * "-ml-"), where each member case's filings are entered too. Appeals court
   * numbers have no type.
   */
  docket: "grouped" | "criminal" | "civil" | "appeal";
  /**
   * The caption says "et al" or "Schedule A", or a notice is on the docket of
   * a defendant numbered above 1, which a criminal case has only when it
   * charges several people.
   */
  severalParties: boolean;
}

export function caseContext(
  caseNumber: string,
  items: readonly Pick<CourtFeedItem, "caption" | "defendant">[],
): CaseContext {
  const type = /-([a-z]{2,4})-/.exec(caseNumber)?.[1];
  return {
    docket:
      type === undefined
        ? "appeal"
        : ["md", "mn", "ml"].includes(type)
          ? "grouped"
          : ["cr", "mj", "po"].includes(type)
            ? "criminal"
            : "civil",
    severalParties: items.some(
      (item) =>
        (item.defendant ?? 1) > 1 ||
        // Courts also write "et el", "et. al." and "et.al".
        /\bet\.?\s?[ae]l\b|\bschedule a\b/i.test(item.caption),
    ),
  };
}

/**
 * An event no pattern knows is kept and shown under the court's own name.
 * Without a case, the result is what the name alone says, which is what
 * storage and retention go by: a case's context can make a step less
 * significant, never more, and never turns it into noise.
 */
export function classifyEntryType(
  entryType: string,
  context?: CaseContext,
): EntryClass {
  const named = classifyEventName(entryType);
  if (!context) return named;
  const rewrite =
    context.docket === "grouped"
      ? IN_GROUPED_DOCKET
      : context.severalParties
        ? WITH_SEVERAL_PARTIES[context.docket]
        : undefined;
  return rewrite?.get(named) ?? named;
}

function classifyEventName(entryType: string): EntryClass {
  const name = eventName(entryType);
  if (
    !OUTCOME_WORDS.test(name) &&
    HOUSEKEEPING.some((pattern) => pattern.test(name))
  )
    return NOISE;
  if (
    !DECISION_WORDS.test(name) &&
    CLERK_NOISE.some((pattern) => pattern.test(name))
  )
    return NOISE;
  for (const [pattern, entryClass] of ENTRY_TYPES) {
    if (pattern.test(name)) return entryClass;
  }
  return { significance: "minor", plain: entryType.trim() };
}

/**
 * Steps that change whether the whole case is open. One docket entry can carry
 * several event names ("Opinion and Order; Order Dismissing Case"), and the
 * one that ends or reopens the case is the step it records.
 */
const CASE_STATE_STEPS: ReadonlySet<EntryClass> = new Set([
  ENDED,
  DROPPED,
  DROPPED_WHOLE,
  FINAL,
  REOPENED,
]);

/** Most significant first, and among equals a change to the whole case first. */
export function byStepRank(left: EntryClass, right: EntryClass): number {
  return (
    RANK[left.significance] - RANK[right.significance] ||
    Number(CASE_STATE_STEPS.has(right)) - Number(CASE_STATE_STEPS.has(left))
  );
}

export const ENTRY_CLASSES: readonly EntryClass[] = [
  NOISE,
  ...new Set([
    ...ENTRY_TYPES.map(([, entryClass]) => entryClass),
    ...IN_GROUPED_DOCKET.values(),
    ...Object.values(WITH_SEVERAL_PARTIES).flatMap((rewrite) => [
      ...rewrite.values(),
    ]),
  ]),
];
