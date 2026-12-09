/**
 * When each part of the pass celebration happens, in ms after the verdict
 * screen starts to show (the screen before it has faded out by then).
 *
 * The owner asked for it to feel unhurried and weighty, like lifting the lid
 * off an Apple box: the title settles on a heavy spring, the verbs arrive on
 * uneven gaps of 140 to 170 ms, each lock squeezes before it opens (one light
 * tick each), one success haptic follows the last verb, and Done comes last.
 */

/** The four verbs, top to bottom: when each row starts to rise. */
export const ROW_AT = [300, 440, 610, 760] as const;

/** How long after its row starts a lock begins to squeeze. */
export const SQUEEZE_AFTER = 220;
/** The squeeze: the lock gives a little before it opens. */
export const SQUEEZE_MS = 110;

/** When each lock opens: the tick, then the verb's symbol settles in. */
export const OPEN_AT = ROW_AT.map((at) => at + SQUEEZE_AFTER + SQUEEZE_MS);

/** How long an opened lock takes to settle into the verb's symbol. */
export const SETTLE_MS = 300;

/** The one success haptic: when the last verb has landed. */
export const SUCCESS_AT = (OPEN_AT[OPEN_AT.length - 1] ?? 0) + SETTLE_MS;

/** The Done button arrives last, as the success lands. */
export const DONE_AT = SUCCESS_AT + 40;
export const DONE_MS = 320;
