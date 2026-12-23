import type { IssuerRegistry } from '@zk-credential/core/src/application/index.js';
import type { Issuer } from '@zk-credential/core/src/domain/index.js';

export const createStaticIssuerRegistry = (issuers: readonly Issuer[]): IssuerRegistry => ({
  list: async () => issuers,
});
