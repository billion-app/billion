import type { AppStringKey } from "../../../i18n/app-strings";
import type { RouterOutputs } from "../../../utils/api";

type Item = RouterOutputs["debate"]["moderationQueue"]["items"][number];
type Reasons = Item["reports"]["reasons"];
type Author = RouterOutputs["debate"]["thread"]["post"]["author"];

const REASON: Record<keyof Reasons, AppStringKey> = {
  abuse: "debate.reports.reason.abuse",
  private_info: "debate.reports.reason.private_info",
  spam: "debate.reports.reason.spam",
  other: "debate.reports.reason.other",
};

/** "3 reports · Abuse", or each reason's count when there are several. */
export function reportSummary(
  count: number,
  reasons: Reasons,
  t: (key: AppStringKey, vars?: { count: number }) => string,
) {
  const entries = (Object.entries(reasons) as [keyof Reasons, number][]).sort(
    (a, b) => b[1] - a[1],
  );
  return [
    t("debate.reports.count", { count }),
    ...entries.map(([reason, n]) =>
      entries.length > 1 ? `${t(REASON[reason])} ${n}` : t(REASON[reason]),
    ),
  ].join(" · ");
}

export function keptCopy(wasHidden: boolean): AppStringKey {
  return wasHidden ? "debate.reports.kept" : "debate.reports.keptVisible";
}

/**
 * After a sign-in, iOS can raise its own prompt over the app and the report
 * sheet closes behind it, so the thanks goes in a toast that is still there
 * afterwards.
 */
export function reportThanks(waitedForSignIn: boolean) {
  return waitedForSignIn ? ("toast" as const) : ("sheet" as const);
}

/** The writer as the debate rows draw them: same name, so the same mascot. */
export function authorOf(
  author: Pick<Item["author"], "id" | "publicName" | "mascot">,
  official: boolean,
  officialName: string,
): Author {
  if (official)
    return { kind: "official", name: officialName, via: "", url: "" };
  if (!author.id) return { kind: "deleted" };
  return {
    kind: "person",
    id: author.id,
    name: author.publicName ?? "",
    isYou: false,
    checkPassedAt: null,
    mascot: author.mascot,
  };
}
