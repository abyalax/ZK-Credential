import { asProofPayload, type Proof } from '@zk-credential/core/src/domain/index.js';
import { BN254_FIELD_ORDER } from '@zk-credential/server/src/infrastructure.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createScenarioContext, prepareAttempt, type ScenarioContext } from '../../experiments/scenarios/context.js';
import { TestLifecycle } from '../support/lifecycle.js';
import { createTestRecorder } from './test-recorder.js';
import { measureExecution } from './timed-execution.js';

/**
 * Systematic mutation of one honest proof of the proposed model. The attack catalogue lists attacks
 * the author thought of (and fixes the outcome of B1-B3 in advance with `openIn`); this test does not
 * depend on that list: it perturbs every proof coordinate and every public signal and requires the
 * engine to reject each mutant. It calls `engine.verify` directly, so it needs no challenge state
 * and a wrongly accepted mutant cannot hide later ones. Needs `pnpm setup:zk`.
 */

interface Payload {
  proof: { pi_a: string[]; pi_b: string[][]; pi_c: string[]; protocol?: string; curve?: string };
  publicSignals: string[];
}

const rewrite = (proof: Proof, edit: (payload: Payload) => void): Proof => {
  const payload = JSON.parse(proof.payload) as Payload;
  edit(payload);
  return { ...proof, payload: asProofPayload(JSON.stringify(payload)) };
};

const plusOne = (value: string): string => (BigInt(value) + 1n).toString();
const minusOne = (value: string): string =>
  BigInt(value) === 0n ? (BN254_FIELD_ORDER - 1n).toString() : (BigInt(value) - 1n).toString();

const setAt = (array: string[] | undefined, index: number, value: string): void => {
  if (array) array[index] = value;
};

interface Mutant {
  readonly name: string;
  readonly apply: (proof: Proof) => Proof;
}

/** Every coordinate of the proof, addressed by a name, a reader and a writer. */
interface Element {
  readonly name: string;
  readonly read: (payload: Payload) => string;
  readonly write: (payload: Payload, value: string) => void;
}

const proofElements = (payload: Payload): Element[] => [
  ...payload.proof.pi_a.map((_, i) => ({
    name: `pi_a[${i}]`,
    read: (p: Payload) => p.proof.pi_a[i] ?? '0',
    write: (p: Payload, value: string) => setAt(p.proof.pi_a, i, value),
  })),
  ...payload.proof.pi_b.flatMap((row, i) =>
    row.map((_, j) => ({
      name: `pi_b[${i}][${j}]`,
      read: (p: Payload) => p.proof.pi_b[i]?.[j] ?? '0',
      write: (p: Payload, value: string) => setAt(p.proof.pi_b[i], j, value),
    })),
  ),
  ...payload.proof.pi_c.map((_, i) => ({
    name: `pi_c[${i}]`,
    read: (p: Payload) => p.proof.pi_c[i] ?? '0',
    write: (p: Payload, value: string) => setAt(p.proof.pi_c, i, value),
  })),
];

const signalMutants = (count: number): Mutant[] =>
  Array.from({ length: count }, (_, i) => {
    const byValue = (name: string, change: (value: string) => string): Mutant => ({
      name: `signal[${i}] ${name}`,
      apply: (proof) => rewrite(proof, (p) => setAt(p.publicSignals, i, change(p.publicSignals[i] ?? '0'))),
    });
    const swaps = Array.from({ length: count - i - 1 }, (_, offset): Mutant => {
      const j = i + 1 + offset;
      return {
        name: `signals ${i} and ${j} swapped`,
        apply: (proof) =>
          rewrite(proof, (p) => {
            const first = p.publicSignals[i] ?? '0';
            setAt(p.publicSignals, i, p.publicSignals[j] ?? '0');
            setAt(p.publicSignals, j, first);
          }),
      };
    });
    return [byValue('+ 1', plusOne), byValue('- 1', minusOne), byValue('= 0', () => '0'), ...swaps];
  }).flat();

const mutants = (honest: Proof): Mutant[] => {
  const payload = JSON.parse(honest.payload) as Payload;
  const proofMutants = proofElements(payload).flatMap((element): Mutant[] => [
    { name: `${element.name} + 1`, apply: (proof) => rewrite(proof, (p) => element.write(p, plusOne(element.read(p)))) },
    // Moving by one ensures the coordinate changes even when its original value is zero.
    { name: `${element.name} - 1`, apply: (proof) => rewrite(proof, (p) => element.write(p, minusOne(element.read(p)))) },
  ]);
  const structural: Mutant[] = [
    { name: 'extra public signal appended', apply: (proof) => rewrite(proof, (p) => p.publicSignals.push('1')) },
    { name: 'first public signal dropped', apply: (proof) => rewrite(proof, (p) => p.publicSignals.shift()) },
  ];

  return [...proofMutants, ...signalMutants(payload.publicSignals.length), ...structural];
};

const SUITE_NAME = 'security-mutation-soundness';
const VARIANT = 'full' as const;

/**
 * Creates an honest proof for mutation testing.
 */
const createHonestProof = async (ctx: ScenarioContext): Promise<Proof> => {
  const prepared = await prepareAttempt(ctx);

  if (!prepared.proof) {
    throw new Error('honest proof could not be generated');
  }

  return prepared.proof;
};

/**
 * Verifies that the original proof is accepted.
 */
const verifyHonestProof = async (ctx: ScenarioContext, proof: Proof): Promise<boolean> => ctx.engine.verify(proof);

/**
 * Verifies every generated mutant and returns the names of accepted mutants.
 */
const verifyMutants = async (ctx: ScenarioContext, proof: Proof, all: Mutant[]): Promise<string[]> => {
  const accepted: string[] = [];

  for (const mutant of all) {
    const verdict = await ctx.engine.verify(mutant.apply(proof)).catch(() => false);

    if (verdict) {
      accepted.push(mutant.name);
    }
  }

  return accepted;
};

/**
 * Creates proofs with modified claims and checks whether all are rejected.
 */
const verifyWrongClaims = async (ctx: ScenarioContext, proof: Proof): Promise<boolean> => {
  const wrongClaims: Proof[] = [
    {
      ...proof,
      publicSignals: {
        ...proof.publicSignals,
        gpaThreshold: (Number(proof.publicSignals.gpaThreshold) + 1) as never,
      },
    },
    {
      ...proof,
      publicSignals: {
        ...proof.publicSignals,
        verifierId: 'someone-else' as never,
      },
    },
  ];

  for (const forged of wrongClaims) {
    const accepted = await ctx.engine.verify(forged).catch(() => false);

    if (accepted) return false;
  }

  return true;
};

/**
 * Verifies that the generated mutant catalogue contains distinct entries.
 */
const verifyMutantCatalogue = (all: Mutant[]): void => {
  expect(all.length).toBeGreaterThan(0);
  expect(new Set(all.map(({ name }) => name)).size).toBe(all.length);
};

// Import tetap sama seperti file asli.

interface ProofFixture {
  ctx: ScenarioContext;
  honest: Proof;
}

type Reporter = ReturnType<typeof createTestRecorder>;

// Isi fixture baru tersedia setelah beforeAll jalan, jadi akses lewat
// fixture.ctx / fixture.honest di dalam `it`, jangan di-destructure di luar.
function setupProofFixture(reporter: Reporter): ProofFixture {
  const fixture = {} as ProofFixture;
  const lifecycle = new TestLifecycle();

  beforeAll(async () => {
    fixture.ctx = await createScenarioContext(VARIANT);
    lifecycle.track(fixture.ctx);
    fixture.honest = await createHonestProof(fixture.ctx);
  });

  afterAll(async () => {
    await lifecycle.close();
    await reporter.flush();
  });

  return fixture;
}

function itAcceptsTheHonestProof(fixture: ProofFixture, reporter: Reporter): void {
  it('accepts the unmodified proof (the mutants are not rejected for an unrelated reason)', async () => {
    const { result, durationMs } = await measureExecution(() =>
      verifyHonestProof(fixture.ctx, fixture.honest),
    );

    reporter.record({
      testId: 'honest-proof-accepted',
      passed: result === true,
      durationMs,
      error: 'Expected honest proof to be accepted',
      metadata: { variant: VARIANT },
    });

    expect(result).toBe(true);
  });
}

function itRejectsEveryMutant(fixture: ProofFixture, reporter: Reporter): void {
  it('rejects every single-element mutant of the proof and its public signals', async () => {
    const all = mutants(fixture.honest);
    const { result: accepted, durationMs } = await measureExecution(() =>
      verifyMutants(fixture.ctx, fixture.honest, all),
    );

    reporter.record({
      testId: 'all-mutants-rejected',
      passed: accepted.length === 0,
      durationMs,
      error: `Accepted mutants: ${accepted.join(', ')}`,
      metadata: {
        variant: VARIANT,
        totalMutants: all.length,
        acceptedMutants: accepted.length,
        acceptedMutantNames: accepted,
      },
    });

    verifyMutantCatalogue(all);
    expect(accepted).toEqual([]);
  });
}

function itRejectsWrongClaims(fixture: ProofFixture, reporter: Reporter): void {
  it('rejects the same proof presented with a different claim', async () => {
    const { result: allRejected, durationMs } = await measureExecution(() =>
      verifyWrongClaims(fixture.ctx, fixture.honest),
    );

    reporter.record({
      testId: 'wrong-claims-rejected',
      passed: allRejected,
      durationMs,
      error: 'Some wrong claims were accepted',
      metadata: { variant: VARIANT, totalWrongClaims: 2 },
    });

    expect(allRejected).toBe(true);
  });
}

describe('mutation soundness of the proposed model (full circuit)', () => {
  const reporter = createTestRecorder(SUITE_NAME);
  const fixture = setupProofFixture(reporter);

  itAcceptsTheHonestProof(fixture, reporter);
  itRejectsEveryMutant(fixture, reporter);
  itRejectsWrongClaims(fixture, reporter);
});