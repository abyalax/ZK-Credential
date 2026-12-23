import type { DisclosureLedger } from '@zk-credential/core/src/application/index.js';
import type { GpaKnowledge } from '@zk-credential/core/src/domain/index.js';
import { INITIAL_GPA_KNOWLEDGE } from '@zk-credential/core/src/domain/index.js';
import { createSerialQueue } from '@zk-credential/shared/src/utilities/json-file.js';

export const createInMemoryDisclosureLedger = (): DisclosureLedger => {
  const serial = createSerialQueue();
  const entries = new Map<string, GpaKnowledge>();
  return {
    update: (credentialId, decide) =>
      serial(async () => {
        // NOSONAR(S7503): Callback returns Promise to satisfy serial queue type requirement
        const { next, result } = decide(entries.get(credentialId) ?? INITIAL_GPA_KNOWLEDGE);
        if (next) entries.set(credentialId, next);
        return result;
      }), // NOSONAR(S7503)
  };
};
