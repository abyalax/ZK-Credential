import { FEATURE_DEFINITIONS, FEATURES } from '@zk-credential/core/src/domain/feature/index.js';
import { publicFeaturesView } from '@zk-credential/server/src/presenters/index.js';
import { describe, expect, it } from 'vitest';
import {
  flagsFromViews,
  FEATURE_DEFINITIONS as WEB_DEFINITIONS,
  FEATURE_NAMES as WEB_NAMES,
} from 'zk-credential-web/src/domain/features.js';

/**
 * The web client re-exports the catalog from `packages/core` (`web/src/domain/features.ts`). This test pins the client's
 * view of the catalog (names, defaults, scopes) and the flag mapping for `GET /api/features`.
 */
describe('feature catalog: server and web client', () => {
  it('lists the same flag names in the same order', () => {
    expect([...WEB_NAMES]).toEqual([...FEATURES]);
  });

  it('matches name, default and scope field by field', () => {
    const server = FEATURE_DEFINITIONS.map(({ name, default: enabled, scope }) => ({ name, default: enabled, scope }));
    const web = WEB_DEFINITIONS.map(({ name, default: enabled, scope }) => ({ name, default: enabled, scope }));
    expect(web).toEqual(server);
  });

  it('reads every flag that GET /api/features reports', () => {
    const features = FEATURE_DEFINITIONS.map(({ name, scope, description }, index) => ({
      name,
      enabled: index % 2 === 0,
      source: 'default' as const,
      scope,
      description,
    }));
    const { features: reported } = publicFeaturesView({ profile: 'custom', features });
    const flags = flagsFromViews(reported);
    expect(reported.map(({ name }) => name)).toEqual([...FEATURES]);
    for (const { name, enabled } of reported) expect(flags[name]).toBe(enabled);
  });
});
