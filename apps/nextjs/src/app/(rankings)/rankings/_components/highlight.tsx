const GOLD_WORD = "font-semibold text-[#ffd60a]";

/** Renders a brief's `**marked**` phrases in gold, everything else as text. */
export function MarkedPhrases({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
        part.startsWith("**") && part.endsWith("**") ? (
          <strong key={index} className={GOLD_WORD}>
            {part.slice(2, -2)}
          </strong>
        ) : (
          part
        ),
      )}
    </>
  );
}

const FIGURE =
  /(\$[\d,.]+(?:\s(?:million|billion|trillion))?|\b\d[\d,.]*\s?(?:percent|%)|\b(?:19|20)\d{2}\b|\b\d[\d,]*\s(?:years?|months?|weeks?|days?|hours?)\b)/gi;

/** Puts the figures a headline already states (money, rates, years, spans) in gold. */
export function Figures({ text }: { text: string }) {
  return (
    <>
      {text.split(FIGURE).map((part, index) =>
        index % 2 === 1 ? (
          <span key={index} className="text-[#ffd60a]">
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </>
  );
}
