/**
 * When each part of the pass celebration happens, in ms after the verdict
 * screen starts to show (the screen before it has faded out by then). Each
 * beat finishes before the next begins: the title lands and holds alone, then
 * each verb's row rises, rests, squeezes its lock and pops it open, one verb
 * at a time. Done arrives last, with the success haptic. About 3.9 s in all.
 */

/** "You passed" lands alone for this long before anything else moves. */
export const TITLE_HOLD_MS = 800;
/** The line under the title arrives with it, not as a beat of its own. */
export const SUBTITLE_AT = 300;

/** The row rises and settles, then rests a moment before its lock moves. */
export const ROW_RISE_MS = 220;
const ROW_REST_MS = 60;
/** How long after its row starts a lock begins to squeeze. */
export const SQUEEZE_AFTER = ROW_RISE_MS + ROW_REST_MS;
/** The squeeze: the lock visibly resists before it opens. */
export const SQUEEZE_MS = 220;

/** How long an opened lock takes to settle into the verb's symbol. */
export const SETTLE_MS = 180;

/**
 * One verb's whole beat, from its row starting to rise to the next row's. The
 * next row waits until this lock has finished settling, so no two things move
 * at once.
 */
export const BEAT_MS = SQUEEZE_AFTER + SQUEEZE_MS + SETTLE_MS;
/** The four verbs, top to bottom: when each row starts to rise. */
export const ROW_AT = [0, 1, 2, 3].map((i) => TITLE_HOLD_MS + i * BEAT_MS);

/** When each lock opens: the tick, then the verb's symbol settles in. */
export const OPEN_AT = ROW_AT.map((at) => at + SQUEEZE_AFTER + SQUEEZE_MS);

/** The one success haptic, as Done arrives: after the last lock has settled. */
export const SUCCESS_AT = (OPEN_AT[OPEN_AT.length - 1] ?? 0) + SETTLE_MS;
export const DONE_AT = SUCCESS_AT;
export const DONE_MS = 240;
