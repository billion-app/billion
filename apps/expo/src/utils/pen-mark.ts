/**
 * The pen mark under a row of cards, drawn for any place between two of them.
 * At rest it is a loop circled round one dot. While the row is swiped it pulls
 * out into a wave, head first, and curls up again round the next dot.
 */

/** Points along the stroke: enough to look like one curve. */
const POINTS = 40;

/** How far the loop has come undone, from 0 on a dot to 1 well between two. */
export function penUndone(place: number) {
  "worklet";
  const between = place - Math.floor(place);
  return Math.min(1, Math.sin(Math.PI * between) * 1.5);
}

export function penMark(
  /** The card in view, with the part of the way to the next. */
  place: number,
  /** The distance from one dot to the next. */
  gap: number,
  /** Where the first dot sits. */
  lead: number,
  middle: number,
) {
  "worklet";
  const from = Math.floor(place);
  const between = place - from;
  // The front of the line leaves first and the back catches up.
  const head = lead + (from + 1 - (1 - between) ** 3) * gap;
  const tail = lead + (from + between ** 3) * gap;
  const undone = penUndone(place);
  const centre = (head + tail) / 2;

  let path = "";
  for (let i = 0; i <= POINTS; i += 1) {
    const along = i / POINTS;
    // A little more than once round, widening so the two ends miss.
    const turn = ((-155 + 405 * along) * Math.PI) / 180;
    const loopX = centre + Math.cos(turn) * (8 + 3 * along);
    const loopY = middle + Math.sin(turn) * (7 + 2.2 * along);
    const waveX = tail - 8 + (head - tail + 16) * along;
    const waveY = middle + Math.sin(along * Math.PI * 3) * 5;
    const x = loopX + (waveX - loopX) * undone;
    const y = loopY + (waveY - loopY) * undone;
    path += `${i === 0 ? "M" : "L"}${Math.round(x * 100) / 100} ${Math.round(y * 100) / 100}`;
  }
  return path;
}
