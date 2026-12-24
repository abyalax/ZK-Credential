/** Comparator that puts the newest timestamp-named folder first (names sort lexicographically by time). */
export const byNewest = (a: string, b: string): number => b.localeCompare(a);
