import type { LoginAttemptStore } from '@zk-credential/core/src/application/identity/index.js';
import type { LoginAttemptState } from '@zk-credential/core/src/domain/identity/index.js';

export const createInMemoryLoginAttemptStore = (): LoginAttemptStore => {
  const store = new Map<string, LoginAttemptState>();

  return {
    get: async (key: string) => store.get(key),
    save: async (key: string, state: LoginAttemptState) => {
      store.set(key, state);
    },
    clear: async (key: string) => {
      store.delete(key);
    },
  };
};
