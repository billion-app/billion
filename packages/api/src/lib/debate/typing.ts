/**
 * Keyboards enter the same words differently: phones curl quotes and join
 * dashes, while a rule or a model answers in plain ones. Every swap here keeps
 * the length, so a place found in the result is the same place in the
 * writer's own text.
 */
export const plainTyping = (text: string) =>
  text
    .replace(/[‘’‛′]/g, "'")
    .replace(/[“”„″]/g, '"')
    .replace(/[‐‑‒–—−]/g, "-")
    .replace(/\s/g, " ");

/** `plainTyping`, and capital letters read as small ones. */
export const foldTyping = (text: string) =>
  plainTyping(text).replace(/[A-Z]/g, (letter) => letter.toLowerCase());
