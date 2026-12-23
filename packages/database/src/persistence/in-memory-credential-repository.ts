import type { CredentialRepository } from '@zk-credential/core/src/application/index.js';
import type { CredentialId, SignedCredential } from '@zk-credential/core/src/domain/index.js';

export const createInMemoryCredentialRepository = (): CredentialRepository => {
  const entries = new Map<CredentialId, SignedCredential>();
  return {
    save: async (credential) => {
      entries.set(credential.credential.id, credential);
    },
    findById: async (id) => entries.get(id),
    list: async () => [...entries.values()],
  };
};
