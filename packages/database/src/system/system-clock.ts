import type { Clock } from '@zk-credential/core/src/application/index.js';

export const systemClock: Clock = { now: () => Date.now() };
