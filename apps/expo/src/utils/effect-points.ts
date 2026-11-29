/**
 * Breaks a dense explanation into one point per idea, and finds the figure
 * worth drawing in each. The words are the writer's own: this only decides
 * where they break.
 */
export type EffectFigure =
  | { kind: "percent"; value: number; text: string }
  | { kind: "money"; text: string };

export interface EffectPoint {
  /** The sentence, with its **bold** marks intact. */
  text: string;
  figure?: EffectFigure;
}

/** Full stops that do not end a sentence. */
const SHORTENED =
  /(?:\b(?:Jan|Feb|Mar|Apr|Aug|Sept?|Oct|Nov|Dec|No|Sec|Dr|Mr|Mrs|Ms|St|Jr|Sr|Inc|Co|vs|approx|e\.g|i\.e)|\b[A-Z](?:\.[A-Z])*)\.$/u;

/** A piece shorter than this reads as a fragment, so it stays with the last. */
const SHORTEST = 18;

function figureIn(text: string): EffectFigure | undefined {
  const percent = /(\d+(?:\.\d+)?)\s?(?:%|percent\b)/u.exec(text);
  const value = Number(percent?.[1]);
  if (percent && value <= 100)
    return { kind: "percent", value, text: `${percent[1]}%` };
  const money =
    /\$\s?\d[\d,]*(?:\.\d+)?(?:\s?(?:trillion|billion|million|thousand)\b)?/u.exec(
      text,
    );
  return money ? { kind: "money", text: money[0] } : undefined;
}

const sentenceCase = (text: string) =>
  text.replace(/^(\**)(\p{Ll})/u, (_, marks: string, first: string) => {
    return marks + first.toLocaleUpperCase();
  });

export function effectPoints(text: string): EffectPoint[] {
  const pieces: string[] = [];
  // Sentences and semicolon clauses, in English, Spanish and Chinese.
  const parts = text
    .trim()
    .split(/(?<=[.!?;])\s+(?=[\p{Lu}\p{Ll}\d*¿¡"“$])|(?<=[。！？；])/u);
  for (const part of parts) {
    const piece = part.trim();
    if (!piece) continue;
    const last = pieces.at(-1);
    const joined =
      last !== undefined &&
      (SHORTENED.test(last) ||
        // A bold phrase must not be cut in half.
        (last.split("**").length - 1) % 2 === 1 ||
        (piece.length < SHORTEST && !/[。！？；]$/u.test(piece)));
    if (joined) pieces[pieces.length - 1] = `${last} ${piece}`;
    else pieces.push(piece);
  }

  return pieces.map((piece) => {
    const sentence = sentenceCase(piece)
      .replace(/;$/u, ".")
      .replace(/；$/u, "。");
    return { text: sentence, figure: figureIn(sentence) };
  });
}
