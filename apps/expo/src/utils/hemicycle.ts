/**
 * Seats in a half circle, for drawing a chamber with its real number of
 * members. Seats are listed from the left side of the room to the right.
 */
export interface Seat {
  x: number;
  y: number;
}

export function hemicycle({
  seats,
  rows,
  inner,
  outer,
  centre,
}: {
  seats: number;
  rows: number;
  inner: number;
  outer: number;
  centre: Seat;
}): Seat[] {
  const radii = Array.from(
    { length: rows },
    (_, row) => inner + ((outer - inner) * row) / Math.max(rows - 1, 1),
  );
  const total = radii.reduce((sum, radius) => sum + radius, 0);
  // Longer rows hold more; the back row takes whatever rounding leaves over.
  const counts = radii.map((radius) => Math.round((seats * radius) / total));
  counts[rows - 1] =
    seats - counts.slice(0, -1).reduce((sum, count) => sum + count, 0);

  return radii
    .flatMap((radius, row) => {
      const count = counts[row] ?? 0;
      return Array.from({ length: count }, (_, index) => {
        const angle = Math.PI * (1 - index / Math.max(count - 1, 1));
        return {
          angle,
          x: centre.x + radius * Math.cos(angle),
          y: centre.y - radius * Math.sin(angle),
        };
      });
    })
    .sort((a, b) => b.angle - a.angle)
    .map(({ x, y }) => ({ x, y }));
}
