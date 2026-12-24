import type { ChallengeStore } from '@zk-credential/core/src/application/index.js';
import type { StoredChallenge } from '@zk-credential/core/src/domain/index.js';
import { createSerialQueue, putEntry, readEntries, writeJsonFile } from '@zk-credential/shared/src/utilities/json-file.js';

/**
 * Challenge store backed by one JSON file, so `challenge` and `verify` can run as separate CLI
 * processes. `markConsumed` is atomic within one process only (serial queue); two processes
 * verifying the same proof at the same instant could both pass. Acceptable for the local
 * research setup, listed in docs/research/threats-to-validity.md.
 */
export const createFileChallengeStore = (path: string): ChallengeStore => {
  const serial = createSerialQueue();
  return {
    save: (challenge) => serial(() => putEntry<StoredChallenge>(path, challenge.value, { challenge, consumedAt: undefined })),
    find: (value) => serial(async () => (await readEntries<StoredChallenge>(path))[value]),
    list: () => serial(async () => Object.values(await readEntries<StoredChallenge>(path))),
    markConsumed: (value, at) =>
      serial(async () => {
        const entries = await readEntries<StoredChallenge>(path);
        const entry = entries[value];
        if (!entry || entry.consumedAt !== undefined) return false;
        await writeJsonFile(path, { ...entries, [value]: { ...entry, consumedAt: at } });
        return true;
      }),
  };
};
