import { runCli } from '@zk-credential/cli/src/index.js';
import { allOn, coreProfile, defaultFeatureSet, type FeatureSet } from '@zk-credential/core/src/domain/index.js';
import type { Container } from '@zk-credential/server/src/composition/index.js';
import { describe, expect, it } from 'vitest';

const capture = () => {
  const out: string[] = [];
  const errors: string[] = [];
  return { out, errors, io: { stdout: (t: string) => out.push(t), stderr: (t: string) => errors.push(t) } };
};

const context = (features: FeatureSet) => ({
  stateDir: '.',
  features,
  openContainer: async (): Promise<Container> => {
    throw new Error('container must not open');
  },
  openReadSlice: () => ({ listCredentials: async () => [], listChallenges: async () => [] }) as never,
  openIdentityContainer: async () => undefined,
  runBench: async () => 0,
});

const without = (name: 'simulation' | 'auth'): FeatureSet => ({
  ...allOn(),
  [name]: { enabled: false, source: 'env' },
});

describe('runCli and feature flags (docs/architecture/feature-flag.md, section 7)', () => {
  it('runs a command whose feature is enabled', async () => {
    const { out, errors, io } = capture();
    expect(await runCli(['scenarios'], io, context(defaultFeatureSet()))).toBe(0);
    expect(errors).toEqual([]);
    expect(JSON.parse(out.join(''))).toBeInstanceOf(Array);
  });

  it.each(['scenarios', 'run'])('exits 1 with FEATURE_DISABLED and a hint for %s when simulation is off', async (name) => {
    const { out, errors, io } = capture();
    expect(await runCli([name], io, context(without('simulation')))).toBe(1);
    expect(out).toEqual([]);
    const text = errors.join('');
    expect(text).toContain('FEATURE_DISABLED: simulation');
    expect(text).toContain('hint: set ZK_FEATURES=simulation=on or edit features.config.json');
  });

  it('disables the identity commands by default and names the auth flag', async () => {
    const { errors, io } = capture();
    expect(await runCli(['auth-secret'], io, context(defaultFeatureSet()))).toBe(1);
    expect(errors.join('')).toContain('FEATURE_DISABLED: auth');
  });

  it('keeps core commands available whatever the flags say', async () => {
    const { errors, io } = capture();
    expect(await runCli(['credentials'], io, context(coreProfile()))).toBe(0);
    expect(await runCli(['features'], io, context(coreProfile()))).toBe(0);
    expect(errors).toEqual([]);
  });

  it('never reports an unknown command as a disabled feature', async () => {
    const { errors, io } = capture();
    expect(await runCli(['nope'], io, context(coreProfile()))).toBe(1);
    const text = errors.join('');
    expect(text).toContain('Unknown command: nope');
    expect(text).not.toContain('FEATURE_DISABLED');
  });

  it('help lists enabled commands and separates the disabled ones', async () => {
    const { out, io } = capture();
    expect(await runCli(['help'], io, context(without('simulation')))).toBe(0);
    const text = out.join('');
    const [enabledPart = '', disabledPart = ''] = text.split('Disabled commands (feature flags):');
    expect(enabledPart).toContain('credentials');
    expect(enabledPart).not.toMatch(/^ {2}scenarios /m);
    expect(disabledPart).toMatch(/scenarios .*\[requires simulation\]/);
    expect(disabledPart).toMatch(/run .*\[requires simulation\]/);
    expect(disabledPart).toContain('set ZK_FEATURES=<feature>=on');
  });

  it('help has no disabled section when every feature is on', async () => {
    const { out, io } = capture();
    await runCli(['help'], io, context(allOn()));
    expect(out.join('')).not.toContain('Disabled commands');
  });
});

describe('features command', () => {
  it('prints profile, value, source and scope of every flag', async () => {
    const { out, io } = capture();
    expect(await runCli(['features'], io, context(defaultFeatureSet()))).toBe(0);
    const shown = JSON.parse(out.join('')) as {
      profile: string;
      features: { name: string; enabled: boolean; source: string; scope: string }[];
    };
    expect(shown.profile).toBe('custom');
    expect(shown.features).toContainEqual({ name: 'auth', enabled: false, source: 'default', scope: 'both' });
    expect(shown.features).toContainEqual({ name: 'disclosure-control', enabled: false, source: 'default', scope: 'server' });
  });

  it('--assert-core passes on the core profile', async () => {
    const { out, errors, io } = capture();
    expect(await runCli(['features', '--assert-core'], io, context(coreProfile()))).toBe(0);
    expect(errors).toEqual([]);
    expect(JSON.parse(out.join('')).profile).toBe('core');
  });

  it('--assert-core exits 1 with MEASUREMENT_PROFILE_VIOLATION when an optional feature is on', async () => {
    const { out, errors, io } = capture();
    expect(await runCli(['features', '--assert-core'], io, context(defaultFeatureSet()))).toBe(1);
    expect(out).toEqual([]);
    const text = errors.join('');
    expect(text).toContain('MEASUREMENT_PROFILE_VIOLATION');
    expect(text).toContain('simulation, manual-flow, api-docs');
  });

  it('without the flag, a non-core profile is only reported', async () => {
    const { io } = capture();
    expect(await runCli(['features'], io, context(allOn()))).toBe(0);
  });
});
