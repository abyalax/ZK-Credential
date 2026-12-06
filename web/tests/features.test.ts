import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  applyFeatureOverrides,
  defaultFeatureFlags,
  FEATURE_NAMES,
  type FeatureFlags,
  flagsFromViews,
  type PageId,
  resolvePage,
  visiblePages,
} from '@/domain';
import { createContainer, createReplayContainer } from '@/infrastructure';
import { createHttpFeatures } from '@/infrastructure/http/http-gateways';
import { createStaticFeatures } from '@/infrastructure/mock/mock-features';

const flags = (overrides: Partial<FeatureFlags>): FeatureFlags => ({ ...defaultFeatureFlags(), ...overrides });

describe('web feature catalog', () => {
  it('defaults match the server catalog: simulation, manual-flow and api-docs on, the rest off', () => {
    expect(defaultFeatureFlags()).toEqual({
      auth: false,
      simulation: true,
      'manual-flow': true,
      'disclosure-control': false,
      'api-docs': true,
    });
  });

  it('has one flag per known name', () => {
    expect(Object.keys(defaultFeatureFlags()).sort()).toEqual([...FEATURE_NAMES].sort());
  });
});

describe('applyFeatureOverrides', () => {
  it.each([
    ['auth=on', { auth: true }],
    ['simulation=off', { simulation: false }],
    ['auth=true, manual-flow=0', { auth: true, 'manual-flow': false }],
    ['profile:core', { simulation: false, 'manual-flow': false, 'api-docs': false }],
    ['profile:all', { auth: true, 'disclosure-control': true }],
    ['profile:core,auth=on', { auth: true, simulation: false, 'manual-flow': false, 'api-docs': false }],
    ['', {}],
  ] as const)('%s', (text, expected) => {
    expect(applyFeatureOverrides(text)).toEqual({ ok: true, flags: flags(expected) });
  });

  it.each([
    ['nope=on', 'UNKNOWN_FEATURE'],
    ['nope', 'UNKNOWN_FEATURE'],
    ['auth=maybe', 'INVALID_VALUE'],
    ['profile:other', 'INVALID_VALUE'],
  ] as const)('rejects %s with %s', (text, error) => {
    expect(applyFeatureOverrides(text)).toMatchObject({ ok: false, error });
  });
});

describe('flagsFromViews', () => {
  it('takes the server answer, ignores unknown names and keeps the default for a flag the server did not report', () => {
    const result = flagsFromViews([
      { name: 'simulation', enabled: false },
      { name: 'auth', enabled: true },
      { name: 'from-the-future', enabled: true },
    ]);
    expect(result).toEqual(flags({ simulation: false, auth: true }));
  });
});

describe('visiblePages', () => {
  const all: readonly PageId[] = ['simulator', 'issuer', 'holder', 'verifier'];

  it('shows every page with the default flags', () => {
    expect(visiblePages(defaultFeatureFlags(), 'mock')).toEqual(all);
    expect(visiblePages(defaultFeatureFlags(), 'http')).toEqual(all);
  });

  it('hides the simulator when simulation is off', () => {
    expect(visiblePages(flags({ simulation: false }), 'http')).toEqual(['issuer', 'holder', 'verifier']);
  });

  it('hides the role pages when manual-flow is off', () => {
    expect(visiblePages(flags({ 'manual-flow': false }), 'http')).toEqual(['simulator']);
  });

  it('a replay never offers the role pages, even with manual-flow on', () => {
    expect(visiblePages(defaultFeatureFlags(), 'replay')).toEqual(['simulator']);
  });

  it('is empty when both page features are off', () => {
    expect(visiblePages(flags({ simulation: false, 'manual-flow': false }), 'http')).toEqual([]);
    expect(visiblePages(flags({ simulation: false }), 'replay')).toEqual([]);
  });

  it('auth, disclosure-control and api-docs own no page', () => {
    expect(visiblePages(flags({ auth: true, 'disclosure-control': true, 'api-docs': false }), 'http')).toEqual(all);
  });
});

describe('resolvePage', () => {
  it('keeps a requested page that is visible', () => {
    expect(resolvePage('holder', ['simulator', 'holder'])).toBe('holder');
  });

  it('falls back to the first visible page when the hash points to a hidden one', () => {
    expect(resolvePage('holder', ['simulator'])).toBe('simulator');
    expect(resolvePage('simulator', ['issuer', 'holder', 'verifier'])).toBe('issuer');
  });

  it('is undefined when nothing is visible', () => {
    expect(resolvePage('simulator', [])).toBeUndefined();
  });
});

describe('mock and replay feature gateway', () => {
  it('serves the catalog defaults without overrides', async () => {
    expect(await createStaticFeatures().features()).toEqual(defaultFeatureFlags());
  });

  it('applies VITE_FEATURES on top of the defaults', async () => {
    expect(await createStaticFeatures('auth=on,simulation=off').features()).toEqual(flags({ auth: true, simulation: false }));
  });

  it('fails fast on a malformed VITE_FEATURES', async () => {
    await expect(createStaticFeatures('simulaton=off').features()).rejects.toThrow('FEATURES_UNKNOWN_FEATURE: simulaton=off');
  });

  it('is wired into the mock and replay containers', async () => {
    expect(await createContainer('mock', 'manual-flow=off').features.features()).toEqual(flags({ 'manual-flow': false }));
    expect(await createReplayContainer([], 'profile:core').features.features()).toEqual(
      applyFeatureOverridesFlags('profile:core'),
    );
  });
});

const applyFeatureOverridesFlags = (text: string): FeatureFlags => {
  const result = applyFeatureOverrides(text);
  if (!result.ok) throw new Error(result.error);
  return result.flags;
};

describe('http feature gateway', () => {
  afterEach(() => vi.unstubAllGlobals());

  const respond = (status: number, body: unknown) =>
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response(JSON.stringify(body), { status }))),
    );

  it('reads GET /api/features', async () => {
    respond(200, {
      features: [
        { name: 'auth', enabled: true },
        { name: 'simulation', enabled: false },
        { name: 'manual-flow', enabled: true },
        { name: 'disclosure-control', enabled: false },
        { name: 'api-docs', enabled: true },
      ],
    });
    expect(await createHttpFeatures().features()).toEqual(flags({ auth: true, simulation: false }));
    expect(vi.mocked(fetch).mock.calls[0]?.[0]).toBe('/api/features');
  });

  it('rejects a malformed answer', async () => {
    respond(200, { features: [{ name: 'auth' }] });
    await expect(createHttpFeatures().features()).rejects.toThrow('FEATURES_INVALID_RESPONSE');
    respond(200, {});
    await expect(createHttpFeatures().features()).rejects.toThrow('FEATURES_INVALID_RESPONSE');
  });

  it('rejects when the server fails, so startup fails fast', async () => {
    respond(500, { error: 'INTERNAL' });
    await expect(createHttpFeatures().features()).rejects.toThrow('INTERNAL');
  });
});
