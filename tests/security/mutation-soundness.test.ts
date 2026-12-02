import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createScenarioContext, prepareAttempt, type ScenarioContext } from '../../experiments/scenarios/context.js';
import { asProofPayload, type Proof } from '../../src/domain/index.js';
import { BN254_FIELD_ORDER } from '../../src/infrastructure/index.js';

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
    { name: `${element.name} = 0`, apply: (proof) => rewrite(proof, (p) => element.write(p, '0')) },
  ]);
  const structural: Mutant[] = [
    { name: 'extra public signal appended', apply: (proof) => rewrite(proof, (p) => p.publicSignals.push('1')) },
    { name: 'first public signal dropped', apply: (proof) => rewrite(proof, (p) => p.publicSignals.shift()) },
  ];
  return [...proofMutants, ...signalMutants(payload.publicSignals.length), ...structural];
};

describe('mutation soundness of the proposed model (full circuit)', () => {
  let ctx: ScenarioContext;
  let honest: Proof;

  beforeAll(async () => {
    ctx = await createScenarioContext('full');
    const prepared = await prepareAttempt(ctx);
    if (!prepared.proof) throw new Error('honest proof could not be generated');
    honest = prepared.proof;
  });

  afterAll(async () => {
    await ctx?.close();
  });

  it('accepts the unmodified proof (the mutants are not rejected for an unrelated reason)', async () => {
    expect(await ctx.engine.verify(honest)).toBe(true);
  });

  it('rejects every single-element mutant of the proof and its public signals', async () => {
    const accepted: string[] = [];
    const all = mutants(honest);
    for (const mutant of all) {
      const verdict = await ctx.engine.verify(mutant.apply(honest)).catch(() => false);
      if (verdict) accepted.push(mutant.name);
    }
    expect(all.length).toBeGreaterThanOrEqual(45);
    expect(accepted).toEqual([]);
  });

  it('rejects the same proof presented with a different claim', async () => {
    const wrongClaims: Proof[] = [
      {
        ...honest,
        publicSignals: { ...honest.publicSignals, gpaThreshold: (Number(honest.publicSignals.gpaThreshold) + 1) as never },
      },
      { ...honest, publicSignals: { ...honest.publicSignals, verifierId: 'someone-else' as never } },
    ];
    for (const forged of wrongClaims) expect(await ctx.engine.verify(forged).catch(() => false)).toBe(false);
  });
});
