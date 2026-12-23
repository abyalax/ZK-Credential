import type { DisclosureLedger } from '@zk-credential/core/src/application/index.js';
import type { GpaKnowledge } from '@zk-credential/core/src/domain/index.js';
import { INITIAL_GPA_KNOWLEDGE } from '@zk-credential/core/src/domain/index.js';
import { createSerialQueue, readJsonFile, writeJsonFile } from '@zk-credential/shared/src/utilities/json-file.js';

type Entries = Record<string, GpaKnowledge>;

/**
 * Disclosure ledger backed by one JSON file, so separate CLI processes share the same budget.
 * Atomic within one process only (serial queue), like the file challenge store; two processes
 * proving at the same instant could both pass the check. Listed in docs/research/threats-to-validity.md.
 */
export const createFileDisclosureLedger = (path: string): DisclosureLedger => {
  const serial = createSerialQueue();
  return {
    update: (credentialId, decide) =>
      serial(async () => {
        const entries = await readJsonFile<Entries>(path, {});
        const { next, result } = decide(entries[credentialId] ?? INITIAL_GPA_KNOWLEDGE);
        if (next) await writeJsonFile(path, { ...entries, [credentialId]: next });
        return result;
      }),
  };
};
