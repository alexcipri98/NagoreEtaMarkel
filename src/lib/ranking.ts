export interface Ranked<T> {
  item: T;
  position: number;
  tied: boolean;
}

export function rankBy<T>(items: T[], score: (item: T) => number, tieBreak: (a: T, b: T) => number = () => 0): Ranked<T>[] {
  const sorted = [...items].sort((a, b) => score(b) - score(a) || tieBreak(a, b));
  const counts = new Map<number, number>();
  for (const item of sorted) counts.set(score(item), (counts.get(score(item)) ?? 0) + 1);
  let position = 0;
  let previous: number | undefined;
  return sorted.map((item, index) => {
    const s = score(item);
    if (s !== previous) {
      position = index + 1;
      previous = s;
    }
    return { item, position, tied: (counts.get(s) ?? 0) > 1 };
  });
}
