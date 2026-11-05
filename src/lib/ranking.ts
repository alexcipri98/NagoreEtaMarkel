export interface Ranked<T> {
  item: T;
  position: number;
  tied: boolean;
}

export function rankBy<T>(items: T[], compare: (a: T, b: T) => number): Ranked<T>[] {
  const sorted = [...items].sort(compare);
  const positions: number[] = [];
  sorted.forEach((item, i) => positions.push(i > 0 && compare(sorted[i - 1], item) === 0 ? positions[i - 1] : i + 1));
  return sorted.map((item, i) => ({
    item,
    position: positions[i],
    tied: (i > 0 && compare(sorted[i - 1], item) === 0) || (i < sorted.length - 1 && compare(item, sorted[i + 1]) === 0),
  }));
}
