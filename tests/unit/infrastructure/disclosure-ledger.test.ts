import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { asCredentialId, INITIAL_GPA_KNOWLEDGE } from '../../../src/domain/index.js';
import { createFileDisclosureLedger, createInMemoryDisclosureLedger } from '../../../src/infrastructure/index.js';
import { TestLifecycle } from '../../support/lifecycle.js';

let dir: string;
let lifecycle: TestLifecycle;
beforeEach(async () => {
  lifecycle = new TestLifecycle();
  dir = await lifecycle.temporaryDirectory('zk-disclosure-');
});
afterEach(async () => lifecycle.close());

const id = asCredentialId('cred-1');

describe.each([
  ['in-memory', () => createInMemoryDisclosureLedger()],
  ['file', () => createFileDisclosureLedger(join(dir, 'disclosure.json'))],
])('%s disclosure ledger', (_name, create) => {
  it('starts from the initial knowledge and stores what decide returns', async () => {
    const ledger = create();
    expect(await ledger.update(id, (current) => ({ result: current }))).toEqual(INITIAL_GPA_KNOWLEDGE);
    await ledger.update(id, () => ({ next: { lo: 300, hi: 400 }, result: undefined }));
    expect(await ledger.update(id, (current) => ({ result: current }))).toEqual({ lo: 300, hi: 400 });
  });

  it('does not interleave concurrent updates', async () => {
    const ledger = create();
    await Promise.all(
      Array.from({ length: 20 }, () =>
        ledger.update(id, (current) => ({ next: { lo: current.lo + 1, hi: current.hi }, result: undefined })),
      ),
    );
    expect((await ledger.update(id, (current) => ({ result: current }))).lo).toBe(20);
  });
});

describe('file disclosure ledger', () => {
  it('persists across instances, as separate CLI processes would', async () => {
    const path = join(dir, 'disclosure.json');
    await createFileDisclosureLedger(path).update(id, () => ({ next: { lo: 200, hi: 400 }, result: undefined }));
    expect(await createFileDisclosureLedger(path).update(id, (current) => ({ result: current }))).toEqual({ lo: 200, hi: 400 });
  });
});
