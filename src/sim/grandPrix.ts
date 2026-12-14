const POINTS = [10, 8, 6, 4, 2, 1];

export function gpPoints(position: number): number {
  return POINTS[position - 1] ?? 0;
}

/** results[r] = racer ids in finishing order for race r. Sorted by points; ties by last race. */
export function gpStandings(results: number[][]): { racer: number; points: number }[] {
  const ids = new Set(results.flat());
  const last = results[results.length - 1] ?? [];
  const rows = [...ids].map((racer) => ({
    racer,
    points: results.reduce((sum, order) => sum + gpPoints(order.indexOf(racer) + 1), 0),
  }));
  rows.sort((a, b) => b.points - a.points || last.indexOf(a.racer) - last.indexOf(b.racer));
  return rows;
}
