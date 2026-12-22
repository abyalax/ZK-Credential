import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { makeResolveFeatures } from '../../../src/application/index.js';
import { allOn, coreProfile, defaultFeatureSet, enabledFeatures, FEATURES } from '../../../src/domain/index.js';
import { DEFAULT_FEATURES_FILE, disclosureFor, loadFeatures } from '../../../src/interfaces/composition/index.js';
import { TestLifecycle } from '../../support/lifecycle.js';

let dir: string;
let lifecycle: TestLifecycle;
beforeEach(async () => {
  lifecycle = new TestLifecycle();
  dir = await lifecycle.temporaryDirectory('zk-load-features-');
});
afterEach(async () => lifecycle.close());

const fileWith = async (features: unknown): Promise<string> => {
  const path = join(dir, 'features.config.json');
  await writeFile(path, JSON.stringify({ version: 1, features }), 'utf8');
  return path;
};

/** An empty `ZK_FEATURES_FILE` ignores the committed file, so the machine's own config cannot leak in. */
const NO_FILE = { ZK_FEATURES_FILE: '' };

describe('loadFeatures', () => {
  it('the committed features.config.json matches the catalog defaults', () => {
    const { features, warnings } = loadFeatures({ ZK_FEATURES_FILE: DEFAULT_FEATURES_FILE });
    expect(enabledFeatures(features)).toEqual(enabledFeatures(defaultFeatureSet()));
    expect(warnings).toEqual([]);
  });

  it('uses catalog defaults when the file is ignored', () => {
    expect(loadFeatures(NO_FILE).features).toEqual(defaultFeatureSet());
  });

  it('reads the file named by ZK_FEATURES_FILE and records its source', async () => {
    const path = await fileWith({ auth: { enabled: true }, simulation: { enabled: false } });
    const { features } = loadFeatures({ ZK_FEATURES_FILE: path });
    expect(features.auth).toEqual({ enabled: true, source: 'file' });
    expect(features.simulation).toEqual({ enabled: false, source: 'file' });
    expect(features['api-docs']).toEqual({ enabled: true, source: 'default' });
  });

  it('lets ZK_FEATURES override the file', async () => {
    const path = await fileWith({ auth: { enabled: true } });
    const { features } = loadFeatures({ ZK_FEATURES_FILE: path, ZK_FEATURES: 'auth=off,simulation=off' });
    expect(features.auth).toEqual({ enabled: false, source: 'env' });
    expect(features.simulation).toEqual({ enabled: false, source: 'env' });
  });

  it('supports the profile tokens', () => {
    expect(loadFeatures({ ...NO_FILE, ZK_FEATURES: 'profile:core' }).features).toEqual(
      Object.fromEntries(FEATURES.map((name) => [name, { enabled: false, source: 'env' }])),
    );
    expect(enabledFeatures(loadFeatures({ ...NO_FILE, ZK_FEATURES: 'profile:all' }).features)).toEqual(enabledFeatures(allOn()));
    expect(enabledFeatures(loadFeatures({ ...NO_FILE, ZK_FEATURES: 'profile:core' }).features)).toEqual(
      enabledFeatures(coreProfile()),
    );
  });

  it('fails fast on a corrupted file, an unknown name and an invalid value', async () => {
    const path = join(dir, 'broken.json');
    await writeFile(path, '{ nope', 'utf8');
    expect(() => loadFeatures({ ZK_FEATURES_FILE: path })).toThrow(/not valid JSON/);
    expect(() => loadFeatures({ ...NO_FILE, ZK_FEATURES: 'nope=on' })).toThrow('Invalid ZK_FEATURES: UNKNOWN_FEATURE');
    expect(() => loadFeatures({ ...NO_FILE, ZK_FEATURES: 'auth=maybe' })).toThrow('Invalid ZK_FEATURES: INVALID_VALUE');
  });
});

describe('disclosure-control parameters and legacy aliases', () => {
  it('builds no policy while the flag is off, even with params in the file', async () => {
    const path = await fileWith({ 'disclosure-control': { enabled: false, params: { thresholdStep: 25, minAnonymitySet: 50 } } });
    expect(loadFeatures({ ZK_FEATURES_FILE: path }).disclosurePolicy).toBeUndefined();
  });

  it('uses the file params when the flag is on', async () => {
    const path = await fileWith({ 'disclosure-control': { enabled: true, params: { thresholdStep: 10, minAnonymitySet: 20 } } });
    expect(loadFeatures({ ZK_FEATURES_FILE: path }).disclosurePolicy).toEqual({ thresholdStep: 10, minAnonymitySet: 20 });
  });

  it('falls back to the documented defaults when switched on without params', () => {
    const loaded = loadFeatures({ ...NO_FILE, ZK_FEATURES: 'disclosure-control=on' });
    expect(loaded.disclosurePolicy).toEqual({ thresholdStep: 25, minAnonymitySet: 50 });
    expect(loaded.warnings).toEqual([]);
  });

  it('the legacy variables enable the flag with a deprecation warning', () => {
    const loaded = loadFeatures({ ...NO_FILE, ZK_THRESHOLD_STEP: '25', ZK_MIN_ANONYMITY_SET: '50' });
    expect(loaded.features['disclosure-control']).toEqual({ enabled: true, source: 'legacy-env' });
    expect(loaded.disclosurePolicy).toEqual({ thresholdStep: 25, minAnonymitySet: 50 });
    expect(loaded.warnings).toHaveLength(1);
    expect(loaded.warnings[0]).toContain('DEPRECATED');
  });

  it('keeps the old fallback of 1 for the legacy variable that is not set', () => {
    expect(loadFeatures({ ...NO_FILE, ZK_THRESHOLD_STEP: '25' }).disclosurePolicy).toEqual({
      thresholdStep: 25,
      minAnonymitySet: 1,
    });
  });

  it('ignores the legacy variables when ZK_FEATURES already decides the flag', () => {
    const off = loadFeatures({ ...NO_FILE, ZK_FEATURES: 'disclosure-control=off', ZK_THRESHOLD_STEP: '25' });
    expect(off.features['disclosure-control']).toEqual({ enabled: false, source: 'env' });
    expect(off.disclosurePolicy).toBeUndefined();
    expect(off.warnings).toEqual([]);
  });

  it('rejects malformed legacy values and invalid policies', () => {
    expect(() => loadFeatures({ ...NO_FILE, ZK_THRESHOLD_STEP: 'abc' })).toThrow(
      'ZK_THRESHOLD_STEP must be a non-negative integer',
    );
    expect(() => loadFeatures({ ...NO_FILE, ZK_THRESHOLD_STEP: '0' })).toThrow('Invalid disclosure policy');
  });
});

describe('container wiring', () => {
  const control = {
    policy: { thresholdStep: 25, minAnonymitySet: 50 },
    ledger: { record: async () => undefined, knowledge: async () => ({ lower: 0, upper: 400 }) },
  } as never;

  it('wires disclosure only when the flag is on', () => {
    expect(disclosureFor(defaultFeatureSet(), control)).toBeUndefined();
    expect(disclosureFor(allOn(), control)).toBe(control);
    expect(disclosureFor(allOn(), undefined)).toBeUndefined();
  });

  it('makeResolveFeatures reports every flag with source, scope and profile', () => {
    const view = makeResolveFeatures({ features: defaultFeatureSet() })();
    expect(view.profile).toBe('custom');
    expect(view.features.map(({ name }) => name)).toEqual([...FEATURES]);
    expect(view.features.find(({ name }) => name === 'disclosure-control')).toMatchObject({
      enabled: false,
      source: 'default',
      scope: 'server',
    });
    expect(makeResolveFeatures({ features: coreProfile() })().profile).toBe('core');
    expect(makeResolveFeatures({ features: allOn() })().profile).toBe('all');
  });
});
