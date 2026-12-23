import Fuse from 'fuse.js';

export interface Entry {
  readonly name: string;
  readonly description: string;
}

export type Search = (query: string) => readonly Entry[];

/** Fuzzy search over names and descriptions; an empty query lists everything in catalog order. */
export const createSearch = (entries: readonly Entry[]): Search => {
  const fuse = new Fuse(entries, {
    keys: [
      { name: 'name', weight: 3 },
      { name: 'description', weight: 1 },
    ],
    threshold: 0.4,
    ignoreLocation: true,
  });
  return (query) => {
    const needle = query.trim();
    if (!needle) return entries;
    const found = fuse.search(needle).map(({ item }) => item);
    // Exact name first, then prefixes, then Fuse's ranking.
    const rank = ({ name }: Entry): number => (name === needle ? 0 : name.startsWith(needle) ? 1 : 2);
    return found.sort((a, b) => rank(a) - rank(b));
  };
};
