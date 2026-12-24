import type { CredentialRepository } from '@zk-credential/core/src/application/index.js';
import type { CredentialId, SignedCredential } from '@zk-credential/core/src/domain/index.js';
import { createSerialQueue, putEntry, readEntries } from '@zk-credential/shared/src/utilities/json-file.js';

/**
 * Credential repository backed by one JSON file, so separate CLI invocations share state.
 * Local research use only: credentials are stored unencrypted.
 */
export const createFileCredentialRepository = (path: string): CredentialRepository => {
  const serial = createSerialQueue();
  return {
    save: (credential) => serial(() => putEntry<SignedCredential>(path, credential.credential.id, credential)),
    findById: (id: CredentialId) => serial(async () => (await readEntries<SignedCredential>(path))[id]),
    list: () => serial(async () => Object.values(await readEntries<SignedCredential>(path))),
  };
};
