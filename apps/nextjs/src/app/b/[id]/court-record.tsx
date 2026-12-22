import type { SharedContent } from "./shared-content";
import type { ReaderLanguage } from "~/app/_lib/reader-language";
import { readerText } from "~/app/_lib/reader-language";
import { partiesLine } from "~/lib/court-timeline";

const LATEST_STEPS = 3;

/**
 * How a court case with no brief reads on the share page. A watched case is
 * its timeline and a document nobody has explained yet is said to be so; both
 * are text Billion did not write, so neither gets the "Written by Billion AI"
 * note and neither shows the court's raw text.
 */
export function courtRecordKind(
  content: Pick<SharedContent, "type" | "isAIGenerated"> & {
    courtTimeline?: unknown;
    courtBrief?: unknown;
  },
): "timeline" | "not_ready" | null {
  if (content.type !== "court_case") return null;
  if (content.courtTimeline) return "timeline";
  return !content.courtBrief && !content.isAIGenerated ? "not_ready" : null;
}

const LOCALE: Record<ReaderLanguage, string> = {
  en: "en-US",
  es: "es-US",
  zh: "zh-CN",
};

type Timeline = NonNullable<
  Extract<SharedContent, { type: "court_case" }>["courtTimeline"]
>;

export function CourtRecord({
  kind,
  timeline,
  language,
  accent,
}: {
  kind: "timeline" | "not_ready";
  timeline?: Timeline;
  language: ReaderLanguage;
  accent: string;
}) {
  const t = (text: string) => readerText(language, text);
  if (kind === "not_ready")
    return (
      <section data-testid="share-court-not-ready">
        <h2 className="font-display mb-2 text-[20px] font-bold">
          {t("The plain-language summary is not ready yet.")}
        </h2>
        <p className="font-sans text-[15px] leading-[24px] text-white/[0.82]">
          {t(
            "Billion has not finished explaining this court record in plain words. Open the court record to read the original text.",
          )}
        </p>
      </section>
    );
  // The parties line is built in English only, so other languages go without it.
  const steps = timeline?.steps ?? [];
  const major = steps.filter((step) => step.significance === "major");
  const who =
    language === "en" && timeline
      ? partiesLine(timeline.parties, timeline.isAppeal)
      : null;
  return (
    <section data-testid="share-court-timeline">
      {who ? (
        <p className="mb-3 font-sans text-[16px] leading-[24px] font-semibold text-white">
          {who}
        </p>
      ) : null}
      <h2 className="font-display mb-3 text-[20px] font-bold">
        {t(
          timeline?.hasEnded
            ? "This case has ended. The main steps"
            : "The main steps so far",
        )}
      </h2>
      <ol className="m-0 list-none space-y-3 p-0">
        {(major.length ? major : steps)
          .slice(0, LATEST_STEPS)
          .map((step, index) => (
            <li key={`${step.date}-${index}`}>
              <p
                className="font-sans text-[12px] font-bold tracking-[0.06em] uppercase"
                style={{ color: accent }}
              >
                {new Date(step.date).toLocaleDateString(LOCALE[language], {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                  timeZone: "UTC",
                })}
              </p>
              <p className="font-sans text-[15px] leading-[24px] text-white/[0.82]">
                {step.plain}
              </p>
            </li>
          ))}
      </ol>
      <p className="text-muted-foreground mt-4 font-sans text-[13px] leading-[19px]">
        {t(
          "Each step is the court's public notice that something was filed. Billion has not read the documents.",
        )}
      </p>
    </section>
  );
}
