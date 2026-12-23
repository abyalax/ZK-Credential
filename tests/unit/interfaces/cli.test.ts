import { parseArgs, parseGpa, runCli } from '@zk-credential/cli/src/index.js';
import { defaultFeatureSet } from '@zk-credential/core/src/domain/feature/index.js';
import type { Container } from '@zk-credential/server/src/composition/index.js';
import { describe, expect, it } from 'vitest';

const capture = () => {
  const out: string[] = [];
  const errors: string[] = [];
  return {
    out,
    errors,
    io: { stdout: (t: string) => out.push(t), stderr: (t: string) => errors.push(t) },
  };
};

describe('runCli', () => {
  it('prints help by default and lists the protocol commands', async () => {
    const { out, io } = capture();
    expect(await runCli([], io)).toBe(0);
    const text = out.join('');
    expect(text).toContain('Usage: pnpm cli');
    for (const name of ['issue', 'challenge', 'prove', 'verify', 'bench']) expect(text).toContain(name);
  });

  it('fails on an unknown command', async () => {
    const { errors, io } = capture();
    expect(await runCli(['nope'], io)).toBe(1);
    expect(errors.join('')).toContain('Unknown command: nope');
  });

  it('reports a missing flag as a usage error and still closes the container', async () => {
    const { errors, io } = capture();
    let closed = false;
    const context = {
      stateDir: '.',
      features: defaultFeatureSet(),
      openReadSlice: () => {
        throw new Error('read slice must not open for this command');
      },
      openContainer: async () =>
        ({
          close: async () => {
            closed = true;
          },
        }) as unknown as Container,
      openIdentityContainer: async () => undefined,
      runBench: async () => 0,
    };
    expect(await runCli(['challenge'], io, context)).toBe(1);
    expect(errors.join('')).toContain('Missing required flag --verifier-id');
    expect(closed).toBe(true);
  });
});

describe('read-only and catalog commands', () => {
  const noContainer = (): Promise<Container> => {
    throw new Error('container must not open');
  };
  const context = (slice: object) => ({
    stateDir: '.',
    features: defaultFeatureSet(),
    openContainer: noContainer,
    openReadSlice: () => slice as never,
    openIdentityContainer: async () => undefined,
    runBench: async () => 0,
  });

  it('lists scenarios without a container and filters by configuration', async () => {
    const all = capture();
    expect(await runCli(['scenarios'], all.io, context({}))).toBe(0);
    const catalog = JSON.parse(all.out.join('')) as { applicableConfigurations: string[] }[];
    const served = capture();
    await runCli(['scenarios', '--configuration=B4'], served.io, context({}));
    const filtered = JSON.parse(served.out.join('')) as unknown[];
    expect(filtered.length).toBeGreaterThan(0);
    expect(filtered.length).toBeLessThan(catalog.length);
  });

  it('passes the verifier filter to the challenge listing', async () => {
    const { io } = capture();
    const seen: unknown[] = [];
    const slice = {
      listChallenges: async (filter: unknown) => {
        seen.push(filter);
        return [];
      },
    };
    expect(await runCli(['challenges', '--verifier-id=v1'], io, context(slice))).toBe(0);
    expect(await runCli(['challenges'], io, context(slice))).toBe(0);
    expect(seen).toEqual([{ verifierId: 'v1' }, {}]);
  });

  it('rejects an unknown configuration or scenario before opening the container', async () => {
    const bad = capture();
    expect(await runCli(['scenarios', '--configuration=Z9'], bad.io, context({}))).toBe(1);
    expect(bad.errors.join('')).toContain('--configuration must be one of');
    const unknown = capture();
    expect(await runCli(['run', '--configuration=B4', '--scenario=nope'], unknown.io, context({}))).toBe(1);
    expect(unknown.errors.join('')).toContain('Operation failed: SCENARIO_UNKNOWN');
    const notApplicable = capture();
    expect(await runCli(['run', '--configuration=A', '--scenario=valid-accepted'], notApplicable.io, context({}))).toBe(1);
    expect(notApplicable.errors.join('')).toContain('Operation failed: SCENARIO_NOT_APPLICABLE');
  });
});

describe('parseArgs', () => {
  it('supports --key=value, --key value and bare flags', () => {
    const parsed = parseArgs(['--a=1', '--b', '2', '--c', '--d=x=y', 'pos']);
    expect(Object.fromEntries(parsed.flags)).toEqual({ a: '1', b: '2', c: 'true', d: 'x=y' });
    expect(parsed.positional).toEqual(['pos']);
  });
});

describe('parseGpa', () => {
  it('scales decimal GPA text by 100', () => {
    expect(parseGpa('3.75', 'gpa')).toBe(375);
    expect(parseGpa('4', 'gpa')).toBe(400);
    expect(parseGpa('3.5', 'gpa')).toBe(350);
  });

  it('rejects scaled, negative and out-of-range values', () => {
    for (const bad of ['375', '-1', '4.01', '3.756', 'abc', '']) expect(() => parseGpa(bad, 'gpa')).toThrow('--gpa');
  });
});
