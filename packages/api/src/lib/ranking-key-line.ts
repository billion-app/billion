/**
 * The sentence of a brief's hook that carries its marked phrase. Briefs mark
 * the useful words with `**bold**`; a ranking row shows that one sentence so
 * the highlight lands where a skimming reader looks.
 */
export function keyLine(hook: string | null | undefined): string | undefined {
  if (!hook) return undefined;
  const sentences = hook.split(/(?<=[.!?])\s+/);
  return sentences.find((sentence) => /\*\*[^*]+\*\*/.test(sentence))?.trim();
}
