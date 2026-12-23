import type { ChallengeStore } from '@zk-credential/core/src/application/index.js';
import type { ChallengeValue, StoredChallenge } from '@zk-credential/core/src/domain/index.js';

export const createInMemoryChallengeStore = (): ChallengeStore => {
  const entries = new Map<ChallengeValue, StoredChallenge>();
  return {
    save: async (challenge) => {
      entries.set(challenge.value, { challenge, consumedAt: undefined });
    },
    find: async (value) => entries.get(value),
    list: async () => [...entries.values()],
    // Single-threaded read-modify-write is atomic here; a real store needs a conditional update.
    markConsumed: async (value, at) => {
      const entry = entries.get(value);
      if (!entry || entry.consumedAt !== undefined) return false;
      entries.set(value, { ...entry, consumedAt: at });
      return true;
    },
  };
};
