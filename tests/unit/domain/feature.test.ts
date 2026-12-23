import {
  allOn,
  coreProfile,
  defaultFeatureSet,
  enabledFeatures,
  FEATURES,
  type FeatureName,
  isEnabled,
  parseFeatureOverrides,
  profileOf,
  resolveFeatureSet,
} from '@zk-credential/core/src/domain/index.js';
import { describe, expect, it } from 'vitest';

const parse = (text: string) => {
  const parsed = parseFeatureOverrides(text, FEATURES);
  if (!parsed.ok) throw new Error(`unexpected parse error: ${parsed.error}`);
  return parsed.value;
};

describe('catalog defaults', () => {
  it('matches the documented defaults', () => {
    const defaults = defaultFeatureSet();
    expect(enabledFeatures(defaults)).toEqual(['simulation', 'manual-flow', 'api-docs']);
    expect(Object.values(defaults).every(({ source }) => source === 'default')).toBe(true);
  });

  it('coreProfile turns every flag off and allOn turns every flag on', () => {
    expect(enabledFeatures(coreProfile())).toEqual([]);
    expect(enabledFeatures(allOn())).toEqual([...FEATURES]);
    expect(profileOf(coreProfile())).toBe('core');
    expect(profileOf(allOn())).toBe('all');
    expect(profileOf(defaultFeatureSet())).toBe('custom');
  });
});

describe('parseFeatureOverrides', () => {
  const valid: readonly (readonly [string, Partial<Record<FeatureName, boolean>>])[] = [
    ['', {}],
    ['auth=on', { auth: true }],
    ['auth=on,simulation=off', { auth: true, simulation: false }],
    [' auth = TRUE , api-docs = 0 ', { auth: true, 'api-docs': false }],
    ['manual-flow=1,disclosure-control=false', { 'manual-flow': true, 'disclosure-control': false }],
    ['profile:core', { auth: false, simulation: false, 'manual-flow': false, 'disclosure-control': false, 'api-docs': false }],
    ['profile:all', { auth: true, simulation: true, 'manual-flow': true, 'disclosure-control': true, 'api-docs': true }],
    [
      'profile:core,auth=on',
      { auth: true, simulation: false, 'manual-flow': false, 'disclosure-control': false, 'api-docs': false },
    ],
    [
      'auth=on,profile:core',
      { auth: false, simulation: false, 'manual-flow': false, 'disclosure-control': false, 'api-docs': false },
    ],
  ];

  it.each(valid)('parses %j', (text, flags) => {
    expect(parse(text).flags).toEqual(flags);
  });

  const invalid: readonly (readonly [string, string])[] = [
    ['nope=on', 'UNKNOWN_FEATURE'],
    ['auth', 'UNKNOWN_FEATURE'],
    ['auth=maybe', 'INVALID_VALUE'],
    ['auth=', 'INVALID_VALUE'],
    ['profile:everything', 'INVALID_VALUE'],
  ];

  it.each(invalid)('rejects %j with %s', (text, error) => {
    expect(parseFeatureOverrides(text, FEATURES)).toEqual({ ok: false, error });
  });
});

describe('resolveFeatureSet precedence', () => {
  const resolved = (layers: Parameters<typeof resolveFeatureSet>[0]) => {
    const result = resolveFeatureSet(layers);
    if (!result.ok) throw new Error(`unexpected error: ${result.error}`);
    return result.value;
  };

  it('uses catalog defaults when no layer is given', () => {
    expect(resolved({})).toEqual(defaultFeatureSet());
  });

  it('lets later layers win: default < file < legacy env < env', () => {
    const set = resolved({
      file: { flags: { auth: true, simulation: false, 'api-docs': false, 'disclosure-control': false } },
      legacyEnv: { flags: { 'disclosure-control': true, simulation: true } },
      env: { flags: { simulation: false, auth: false } },
    });
    expect(set.auth).toEqual({ enabled: false, source: 'env' });
    expect(set.simulation).toEqual({ enabled: false, source: 'env' });
    expect(set['disclosure-control']).toEqual({ enabled: true, source: 'legacy-env' });
    expect(set['api-docs']).toEqual({ enabled: false, source: 'file' });
    expect(set['manual-flow']).toEqual({ enabled: true, source: 'default' });
  });

  it('records the source of a flag even when the value equals the default', () => {
    expect(resolved({ file: { flags: { simulation: true } } }).simulation).toEqual({ enabled: true, source: 'file' });
  });

  it('rejects a name outside the catalog', () => {
    const layers = { file: { flags: { bogus: true } } } as unknown as Parameters<typeof resolveFeatureSet>[0];
    expect(resolveFeatureSet(layers)).toEqual({ ok: false, error: 'UNKNOWN_FEATURE' });
  });

  it('rejects a non-boolean value', () => {
    const layers = { env: { flags: { auth: 'on' } } } as unknown as Parameters<typeof resolveFeatureSet>[0];
    expect(resolveFeatureSet(layers)).toEqual({ ok: false, error: 'INVALID_VALUE' });
  });

  it('isEnabled reads the resolved state', () => {
    expect(isEnabled(resolved({ env: { flags: { auth: true } } }), 'auth')).toBe(true);
  });
});
