import { PUBLIC_DATA_KEYS, privateDataKeys, type RunEvent } from '@zk-credential/core/src/application/index.js';
import { expect } from 'vitest';

export const expectNoPrivateData = (events: readonly RunEvent[]): void => {
  for (const event of events) expect(privateDataKeys(event.data)).toEqual([]);
};

export const expectPublicInOrderEvents = (events: readonly RunEvent[]): void => {
  expect(events.every((event, index) => event.seq === index)).toBe(true);
  for (const event of events) {
    for (const key of Object.keys(event.data ?? {})) expect(PUBLIC_DATA_KEYS).toContain(key);
  }
};
