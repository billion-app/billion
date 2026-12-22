/** `text` cut around every `part`, keeping `part` as its own piece. */
export function splitAround(text: string, part: string) {
  return text
    .split(part)
    .flatMap((piece, i) => (i ? [part, piece] : [piece]))
    .filter(Boolean);
}
