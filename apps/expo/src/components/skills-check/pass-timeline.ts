/**
 * When each part of the pass celebration happens, in ms after the verdict
 * screen starts to show (the screen before it has faded out by then). The
 * whole thing runs about 3.2 s, slow enough to watch each lock give way.
 */

/** "You passed" lands alone for this long before anything else moves. */
export const TITLE_HOLD_MS = 700;

/** The four verbs, top to bottom: when each row starts to rise. */
export const ROW_AT = [800, 1130, 1500, 1860] as const;

/** How long after its row starts a lock begins to squeeze. */
export const SQUEEZE_AFTER = 360;
/** The squeeze: the lock visibly resists before it opens. */
export const SQUEEZE_MS = 200;

/** When each lock opens: the tick, then the verb's symbol settles in. */
export const OPEN_AT = ROW_AT.map((at) => at + SQUEEZE_AFTER + SQUEEZE_MS);

/** How long an opened lock takes to settle into the verb's symbol. */
export const SETTLE_MS = 300;

/** The one success haptic: after the last lock has opened. */
export const SUCCESS_AT = (OPEN_AT[OPEN_AT.length - 1] ?? 0) + 250;

/** The Done button arrives last. */
export const DONE_AT = SUCCESS_AT + 150;
export const DONE_MS = 240;
