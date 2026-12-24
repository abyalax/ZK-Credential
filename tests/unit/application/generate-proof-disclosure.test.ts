import { anonymitySetSize, createDisclosurePolicy } from '@zk-credential/core/src/domain/index.js';
import { createInMemoryDisclosureLedger } from '@zk-credential/server/src/infrastructure.js';
import { describe, expect, it } from 'vitest';
import { testHolderPrivateKey } from '../../support/fakes.js';
import { createHarness, gpa, verifierA, verifierB } from '../../support/harness.js';

const control = (thresholdStep: number, minAnonymitySet: number) => {
  const policy = createDisclosurePolicy({ thresholdStep, minAnonymitySet });
  if (!policy.ok) throw new Error(policy.error);
  return { policy: policy.value, ledger: createInMemoryDisclosureLedger() };
};

const request = async (h: ReturnType<typeof createHarness>, credentialId: never, threshold: number, verifier = verifierA) => {
  const challenge = await h.issueChallenge({ verifierId: verifier });
  return h.generateProof({
    credentialId,
    holderPrivateKey: testHolderPrivateKey,
    request: { verifierId: verifier, challenge: challenge.value, gpaThreshold: gpa(threshold) },
  });
};

/** A harness with a 375 GPA credential and the disclosure budget used by these tests. */
const withCredential = async () => {
  const h = createHarness({ disclosure: control(25, 50) });
  const id = (await h.issueTestCredential(375)) as never;
  return { h, id };
};

describe('generateProof with disclosure control', () => {
  it('answers a bisecting verifier until the anonymity set would drop below the minimum', async () => {
    const { h, id } = await withCredential();

    expect((await request(h, id, 200)).ok).toBe(true);
    expect((await request(h, id, 300)).ok).toBe(true);
    expect((await request(h, id, 350)).ok).toBe(true);
    expect(await request(h, id, 375)).toEqual({ ok: false, error: 'DISCLOSURE_BUDGET_EXHAUSTED' });
  });

  it('counts answers across verifier ids, because verifier ids are free to mint', async () => {
    const { h, id } = await withCredential();

    expect((await request(h, id, 300, verifierA)).ok).toBe(true);
    expect((await request(h, id, 350, verifierB)).ok).toBe(true);
    expect(await request(h, id, 375, verifierA)).toEqual({ ok: false, error: 'DISCLOSURE_BUDGET_EXHAUSTED' });
    expect(await request(h, id, 375, verifierB)).toEqual({ ok: false, error: 'DISCLOSURE_BUDGET_EXHAUSTED' });
  });

  it('keeps the budget per credential', async () => {
    const h = createHarness({ disclosure: control(25, 50) });
    const first = (await h.issueTestCredential(375)) as never;
    const second = (await h.issueTestCredential(375)) as never;

    expect((await request(h, first, 350)).ok).toBe(true);
    expect((await request(h, first, 375)).ok).toBe(false);
    expect((await request(h, second, 300)).ok).toBe(true);
  });
});

describe('generateProof with disclosure control: edge cases', () => {
  it('rejects thresholds off the grid before any proof is built', async () => {
    const h = createHarness({ disclosure: control(25, 1) });
    const id = (await h.issueTestCredential(375)) as never;
    expect(await request(h, id, 310)).toEqual({ ok: false, error: 'THRESHOLD_NOT_ON_GRID' });
  });

  it('records a failed attempt too, since "cannot prove" tells the verifier gpa < T', async () => {
    const h = createHarness({ disclosure: control(1, 100) });
    const id = (await h.issueTestCredential(250)) as never;

    expect(await request(h, id, 300)).toEqual({ ok: false, error: 'ATTRIBUTE_BELOW_THRESHOLD' });
    // Knowledge is now 0..299; a request at 250 would leave 50..299 or 0..249: both fine, 120 would not be.
    expect(await request(h, id, 290)).toEqual({ ok: false, error: 'DISCLOSURE_BUDGET_EXHAUSTED' });
  });

  it('serialises concurrent requests so they cannot both pass against the same old knowledge', async () => {
    const disclosure = control(1, 100);
    const h = createHarness({ disclosure });
    const id = (await h.issueTestCredential(375)) as never;

    await Promise.all([request(h, id, 250), request(h, id, 300), request(h, id, 340), request(h, id, 360)]);

    const final = await disclosure.ledger.update(id, (current) => ({ result: current }));
    expect(anonymitySetSize(final)).toBeGreaterThanOrEqual(100);
  });

  it('keeps the old behaviour when no policy is configured', async () => {
    const h = createHarness();
    const id = (await h.issueTestCredential(375)) as never;
    for (const threshold of [200, 300, 350, 374, 375]) expect((await request(h, id, threshold)).ok).toBe(true);
  });
});
