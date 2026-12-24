import { makeGetIssuerProfile, makeListChallenges } from '@zk-credential/core/src/application/index.js';
import { asChallengeValue, asVerifierId, createChallenge } from '@zk-credential/core/src/domain/index.js';
import { createInMemoryChallengeStore, createStaticIssuerRegistry } from '@zk-credential/server/src/infrastructure.js';
import { describe, expect, it } from 'vitest';
import { createFakeClock, testIssuer } from '../../support/fakes.js';
import { createHarness } from '../../support/harness.js';

/** Lists the challenges of a harness through the use case, using its clock. */
const listFor = (harness: ReturnType<typeof createHarness>) =>
  makeListChallenges({ challenges: harness.challenges, clock: harness.clock });

describe('makeListChallenges', () => {
  it('returns newest first with the status at the current time', async () => {
    const clock = createFakeClock(10_000);
    const challenges = createInMemoryChallengeStore();
    const make = (hex: string, now: number, ttlMs: number) =>
      createChallenge({ value: asChallengeValue(hex.repeat(31)), verifierId: asVerifierId('v'), now, ttlMs });
    const [old, used, fresh] = [make('aa', 1_000, 100), make('bb', 5_000, 100_000), make('cc', 9_000, 100_000)];
    for (const challenge of [old, used, fresh]) await challenges.save(challenge);
    await challenges.markConsumed(used.value, 6_000);

    const listed = await makeListChallenges({ challenges, clock })();
    expect(listed.map(({ challenge, status }) => [challenge.value.slice(0, 2), status])).toEqual([
      ['cc', 'issued'],
      ['bb', 'consumed'],
      ['aa', 'expired'],
    ]);
  });

  it('turns a live challenge into expired as the clock advances', async () => {
    const harness = createHarness();
    const challenge = await harness.issueChallenge({ verifierId: asVerifierId('v'), ttlMs: 1_000 });
    const list = listFor(harness);
    expect((await list())[0]?.status).toBe('issued');
    harness.clock.advance(1_000);
    expect((await list())[0]).toMatchObject({ challenge: { value: challenge.value }, status: 'expired' });
  });

  it('keeps only the challenges of the requested verifier', async () => {
    const harness = createHarness();
    await harness.issueChallenge({ verifierId: asVerifierId('v1'), ttlMs: 1_000 });
    await harness.issueChallenge({ verifierId: asVerifierId('v2'), ttlMs: 1_000 });
    const list = listFor(harness);
    expect((await list({ verifierId: asVerifierId('v2') })).map(({ challenge }) => challenge.verifierId)).toEqual(['v2']);
    expect(await list()).toHaveLength(2);
  });
});

describe('makeGetIssuerProfile', () => {
  it('reports whether the registry trusts the configured issuer', async () => {
    expect(await makeGetIssuerProfile({ issuer: testIssuer, issuers: createStaticIssuerRegistry([testIssuer]) })()).toEqual({
      issuer: testIssuer,
      registered: true,
    });
    expect((await makeGetIssuerProfile({ issuer: testIssuer, issuers: createStaticIssuerRegistry([]) })()).registered).toBe(
      false,
    );
  });
});
