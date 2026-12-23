import { randomBytes } from 'node:crypto';
import type { Randomness } from '@zk-credential/core/src/application/index.js';

export const cryptoRandomness: Randomness = {
  hex: (bytes) => randomBytes(bytes).toString('hex'),
};
