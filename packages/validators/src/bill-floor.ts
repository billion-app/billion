import { actionChamber } from "./bill-status";

/** Version code of a measure text read from the Congressional Record. */
export const CONGRESSIONAL_RECORD_VERSION_CODE = "crec";

export type BillTextOrigin =
  | "official"
  | "congressional-record"
  | "draft"
  | "state";

export function billTextOrigin(code: string): BillTextOrigin {
  switch (code) {
    case CONGRESSIONAL_RECORD_VERSION_CODE:
      return "congressional-record";
    case "draft":
      return "draft";
    case "stored":
      return "state";
    default:
      return "official";
  }
}

export interface BillTextProvenance {
  origin: BillTextOrigin;
  label: string;
  url: string | null;
  date: string | null;
}

export function billTextProvenance(version: {
  code: string;
  label: string;
  url: string | null;
  versionDate: string | null;
}): BillTextProvenance {
  return {
    origin: billTextOrigin(version.code),
    label: version.label,
    url: version.url,
    date: version.versionDate,
  };
}

export type FloorChamber = "House" | "Senate";

export interface ChamberDecision {
  chamber: FloorChamber;
  result: "passed" | "failed";
  method:
    | "unanimous-consent"
    | "without-objection"
    | "voice-vote"
    | "recorded-vote"
    | null;
  tally: { yeas: number; nays: number; roll: number | null } | null;
  /** Taken up under suspension of the rules, which needs two thirds. */
  suspension: boolean;
}

interface DecisionRule {
  pattern: RegExp;
  chamber: FloorChamber;
  result: ChamberDecision["result"];
}

/**
 * Lines that mention an agreed-to or passed outcome without deciding the
 * measure itself. They are checked first so no later rule can claim them.
 */
const NOT_A_DECISION: readonly RegExp[] = [
  /^(?:motion|cloture|upon reconsideration|amendment|considered|message|received|referred|placed|measure laid|by unanimous consent agreement|nomination|confirmed|committee|senate committee|house committee|the committee)\b/i,
  /\b(?:motion to (?:reconsider|proceed|table|refer|adjourn)|cloture|discharged|withdrawn|reconsider(?:ation)?)\b/i,
];

// A House vote line is "On <question> <Outcome> <how>", where the question is
// the passage of the measure or a motion to pass or agree to it.
const HOUSE_QUESTION = String.raw`^on (?:passage|agreeing to\b|motion (?:to|that the house) (?:suspend the rules and )?(?:pass|agree|concur)\b).*?`;

const DECISION_RULES: readonly DecisionRule[] = [
  {
    pattern: new RegExp(
      HOUSE_QUESTION + String.raw`\s(?:passed|agreed to)\b`,
      "i",
    ),
    chamber: "House",
    result: "passed",
  },
  {
    pattern: new RegExp(
      HOUSE_QUESTION + String.raw`\s(?:failed|not agreed to)\b`,
      "i",
    ),
    chamber: "House",
    result: "failed",
  },
  {
    pattern: /^(?:measure )?passed senate\b/i,
    chamber: "Senate",
    result: "passed",
  },
  {
    pattern: /^(?:concurrent |joint )?resolution agreed to in senate\b/i,
    chamber: "Senate",
    result: "passed",
  },
  {
    pattern: /^submitted in the senate\b.*\bagreed to\b/i,
    chamber: "Senate",
    result: "passed",
  },
  {
    pattern: /^introduced in the senate\b.*\bpassed\b/i,
    chamber: "Senate",
    result: "passed",
  },
  {
    pattern: /^senate agreed\b.*\bhouse amendments?\b/i,
    chamber: "Senate",
    result: "passed",
  },
  {
    pattern: /^failed of passage in senate\b/i,
    chamber: "Senate",
    result: "failed",
  },
];

const METHOD_RULES: readonly {
  pattern: RegExp;
  method: NonNullable<ChamberDecision["method"]>;
}[] = [
  { pattern: /\bunanimous consent\b/i, method: "unanimous-consent" },
  { pattern: /\bwithout objection\b/i, method: "without-objection" },
  { pattern: /\bvoice vote\b/i, method: "voice-vote" },
  {
    pattern: /\b(?:yeas? and nays?|yea-nay|recorded vote)\b/i,
    method: "recorded-vote",
  },
];

// Congress.gov's status label, e.g. "Passed/agreed to in House: On motion ...".
const STATUS_LABEL =
  /^(?:passed\/agreed to|passed|agreed to) in (?:house|senate):\s*/i;

function parseTally(text: string): ChamberDecision["tally"] {
  const votes = /\b(\d+)\s*-\s*(\d+)\b/.exec(text);
  if (!votes?.[1] || !votes[2]) return null;
  const roll =
    /(?:roll no\.?|record vote (?:number|no\.?))\s*:?\s*[A-Za-z]*(\d+)/i.exec(
      text,
    )?.[1];
  return {
    yeas: Number(votes[1]),
    nays: Number(votes[2]),
    roll: roll ? Number(roll) : null,
  };
}

/**
 * Parse one action line into the final decision it records, or null when the
 * line is anything else: a motion to reconsider, cloture, an amendment, a
 * referral or a nomination. The first rule that matches wins.
 *
 * A hint that names the other chamber rejects the line, so a Senate source
 * never yields a House decision.
 */
export function classifyChamberDecision(
  actionText: string,
  chamberHint?: FloorChamber,
): ChamberDecision | null {
  const flat = actionText
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const labelChamber = STATUS_LABEL.test(flat)
    ? actionChamber(flat.toLowerCase(), "")
    : undefined;
  const text = flat.replace(STATUS_LABEL, "");

  if (NOT_A_DECISION.some((pattern) => pattern.test(text))) return null;
  const rule = DECISION_RULES.find((candidate) => candidate.pattern.test(text));
  if (!rule) return null;
  if (labelChamber && labelChamber !== rule.chamber) return null;
  if (chamberHint && chamberHint !== rule.chamber) return null;

  const method =
    METHOD_RULES.find((candidate) => candidate.pattern.test(text))?.method ??
    null;
  return {
    chamber: rule.chamber,
    result: rule.result,
    method,
    tally: method === "recorded-vote" ? parseTally(text) : null,
    suspension: /\bsuspend the rules\b/i.test(text),
  };
}

export interface BillAction {
  date: string;
  text: string;
  type?: string;
  actionCode?: string;
  /** Present on an action Billion took from a chamber's floor log. */
  source?: "floor-log";
}

export type BillExplanation =
  | { state: "ready" }
  | {
      state: "pending";
      passage:
        | (ChamberDecision & {
            date: string;
            reportedBy: "floor-log" | "congress.gov";
          })
        | null;
      awaiting: "text" | "explanation";
    };

/**
 * Whether a bill can show its explanation. A bill is pending when it has
 * neither a brief nor an article and either the floor log touched it or it
 * has no description. Every other bill reads as it did before floor logs.
 */
export function billExplanation(args: {
  hasBrief: boolean;
  hasArticle: boolean;
  description: string | null | undefined;
  actions: readonly BillAction[] | null | undefined;
  text: string | null | undefined;
}): BillExplanation {
  if (args.hasBrief || args.hasArticle) return { state: "ready" };
  const actions = args.actions ?? [];
  const floorTouched = actions.some((action) => action.source === "floor-log");
  if (args.description?.trim() && !floorTouched) return { state: "ready" };

  let passage: Extract<BillExplanation, { state: "pending" }>["passage"] = null;
  for (const action of actions) {
    const decision = classifyChamberDecision(action.text);
    if (!decision) continue;
    if (passage && action.date < passage.date) continue;
    passage = {
      ...decision,
      date: action.date,
      reportedBy: action.source === "floor-log" ? "floor-log" : "congress.gov",
    };
  }
  return {
    state: "pending",
    passage,
    awaiting: args.text?.trim() ? "explanation" : "text",
  };
}

const METHOD_SENTENCES: Record<
  NonNullable<ChamberDecision["method"]>,
  string
> = {
  "unanimous-consent":
    "It was approved by unanimous consent. That means no one objected, so there was no recorded vote.",
  "without-objection":
    "It was approved without objection. That means no one objected, so there was no recorded vote.",
  "voice-vote":
    "It was approved by voice vote. Members called out yes or no, and no one recorded each name.",
  "recorded-vote": "",
};

function longDate(isoDate: string): string {
  const day = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(day.getTime())) return "";
  return day.toLocaleDateString("en-US", {
    timeZone: "UTC",
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

function passageSentences(
  passage: NonNullable<
    Extract<BillExplanation, { state: "pending" }>["passage"]
  >,
  billNumber: string,
): string[] {
  const when = longDate(passage.date);
  const onDate = when ? ` on ${when}` : "";
  const verb = /res/i.test(billNumber) ? "agreed to" : "passed";
  const sentences =
    passage.result === "passed"
      ? [`The ${passage.chamber} ${verb} this${onDate}.`]
      : [`The ${passage.chamber} voted this down${onDate}.`];
  if (passage.method) {
    const sentence = METHOD_SENTENCES[passage.method];
    if (sentence) sentences.push(sentence);
  }
  if (passage.tally) {
    sentences.push(
      `The vote was ${passage.tally.yeas} yes to ${passage.tally.nays} no.`,
    );
  }
  if (passage.suspension) {
    sentences.push(
      passage.result === "passed"
        ? "It used a fast process that needs two thirds of members to agree."
        : "It did not get the two thirds that a fast process needs.",
    );
  }
  sentences.push(
    passage.reportedBy === "floor-log"
      ? `This comes from the ${passage.chamber} floor log.`
      : "This comes from Congress.gov.",
  );
  return sentences;
}

export interface PendingPlainLines {
  /** What the floor did, then the facts that explain how. */
  facts: string[];
  /** What Billion is still doing about it. */
  waiting: string[];
}

/**
 * The only words a pending bill shows: floor facts, then what Billion is
 * still doing. It states nothing the floor record does not.
 */
export function pendingPlainLines(
  explanation: Extract<BillExplanation, { state: "pending" }>,
  billNumber: string,
): PendingPlainLines {
  const facts = explanation.passage
    ? passageSentences(explanation.passage, billNumber)
    : [`${billNumber} is new, and we have no details yet.`];
  const waiting = [
    explanation.awaiting === "text"
      ? "The text is not published yet."
      : "The text is out.",
    "Billion is writing a plain-language explanation.",
    explanation.awaiting === "text"
      ? "It will appear here once the text is printed."
      : "It will appear here soon.",
  ];
  return { facts, waiting };
}

/** The same words as one paragraph, for builds that predate `explanation`. */
export function pendingPlainText(
  explanation: Extract<BillExplanation, { state: "pending" }>,
  officialUrl: string | null | undefined,
  billNumber: string,
): string {
  const { facts, waiting } = pendingPlainLines(explanation, billNumber);
  const paragraph = [...facts, ...waiting].join(" ");
  return officialUrl
    ? `${paragraph}\n\nOfficial record: ${officialUrl}`
    : paragraph;
}
