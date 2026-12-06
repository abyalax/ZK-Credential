import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FeatureName, FeatureSet } from '../../../src/domain/index.js';
import { allOn, coreProfile, defaultFeatureSet, FEATURES } from '../../../src/domain/index.js';
import { createApp, FEATURE_ROUTES, formatFeatureBanner } from '../../../src/interfaces/http/index.js';
import { listRoutes } from '../../support/routes.js';
import { createSimulationServices } from '../../support/simulation-services.js';

/**
 * P11.4 (docs/architecture/feature-flag.md, section 6 and 10): the flag x route matrix. A feature that is
 * on behaves as before; one that is off is absent and answers 404 `FEATURE_DISABLED`; core routes never change.
 */

const quietLogger = { error: () => undefined };

interface Running {
  readonly base: string;
}

const servers: Server[] = [];

const start = async (features: FeatureSet): Promise<Running> => {
  const { services } = createSimulationServices({}, { features });
  const { app } = await createApp({ services, features, logger: quietLogger });
  const server: Server = await new Promise((resolve) => {
    const listening = app.listen(0, '127.0.0.1', () => resolve(listening));
  });
  servers.push(server);
  return { base: `http://127.0.0.1:${(server.address() as AddressInfo).port}` };
};

afterEach(async () => {
  await Promise.all(
    servers.splice(0).map(
      (server) =>
        new Promise<void>((resolve) => {
          server.close(() => resolve());
          server.closeAllConnections();
        }),
    ),
  );
  vi.doUnmock('../../../src/interfaces/http/routes/docs.js');
  vi.resetModules();
});

interface Reply {
  readonly status: number;
  readonly body: { error?: string; feature?: string; features?: Record<string, unknown>[] } | undefined;
}

const call = async ({ base }: Running, method: string, path: string): Promise<Reply> => {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    ...(method === 'POST' ? { body: '{}' } : {}),
  });
  const text = await response.text();
  try {
    return { status: response.status, body: JSON.parse(text) as Reply['body'] };
  } catch {
    return { status: response.status, body: undefined }; // the Scalar page is HTML
  }
};

const withFlag = (features: FeatureSet, name: FeatureName, enabled: boolean): FeatureSet => ({
  ...features,
  [name]: { enabled, source: 'default' },
});

const GATED: readonly { readonly feature: FeatureName; readonly routes: readonly (readonly [string, string])[] }[] = [
  {
    feature: 'manual-flow',
    routes: [
      ['GET', '/api/issuer'],
      ['GET', '/api/issuer/credentials'],
      ['POST', '/api/issuer/credentials'],
      ['GET', '/api/holder/credentials'],
      ['POST', '/api/holder/proofs'],
      ['GET', '/api/verifier/challenges'],
      ['POST', '/api/verifier/challenges'],
      ['POST', '/api/verifier/verifications'],
    ],
  },
  {
    feature: 'simulation',
    routes: [
      ['GET', '/api/scenarios'],
      ['POST', '/api/runs'],
      ['GET', '/api/runs/r0/events'],
    ],
  },
  {
    feature: 'api-docs',
    routes: [
      ['GET', '/api/openapi.json'],
      ['GET', '/api/docs'],
      ['GET', '/api/docs/assets/standalone.js'],
    ],
  },
];

const isDisabledReply = (reply: Reply, feature: string): boolean =>
  reply.status === 404 && reply.body?.error === 'FEATURE_DISABLED' && reply.body.feature === feature;

describe('GET /api/features', () => {
  it('is public and lists every flag with name and enabled only', async () => {
    const running = await start(defaultFeatureSet());
    const reply = await call(running, 'GET', '/api/features');
    expect(reply.status).toBe(200);
    expect(reply.body?.features?.map((item) => item.name)).toEqual([...FEATURES]);
    for (const item of reply.body?.features ?? []) {
      expect(Object.keys(item).sort()).toEqual(['enabled', 'name']);
    }
  });

  it('reports the set the server was started with', async () => {
    const features = withFlag(withFlag(defaultFeatureSet(), 'auth', true), 'simulation', false);
    const reply = await call(await start(features), 'GET', '/api/features');
    const enabled = Object.fromEntries((reply.body?.features ?? []).map((item) => [item.name, item.enabled]));
    expect(enabled).toEqual({
      auth: true,
      simulation: false,
      'manual-flow': true,
      'disclosure-control': false,
      'api-docs': true,
    });
  });

  it('stays available when every optional feature is off', async () => {
    const reply = await call(await start(coreProfile()), 'GET', '/api/features');
    expect(reply.status).toBe(200);
    expect(reply.body?.features?.every((item) => item.enabled === false)).toBe(true);
  });
});

describe('flag x route matrix', () => {
  for (const { feature, routes } of GATED) {
    describe(feature, () => {
      it('on: its routes behave as before, and nothing answers FEATURE_DISABLED', async () => {
        const running = await start(withFlag(defaultFeatureSet(), feature, true));
        for (const [method, path] of routes) {
          const reply = await call(running, method, path);
          expect(reply.body?.error, `${method} ${path}`).not.toBe('FEATURE_DISABLED');
          expect(reply.body?.error, `${method} ${path}`).not.toBe('NOT_FOUND');
        }
      });

      it('off: its routes answer 404 FEATURE_DISABLED and the other features are untouched', async () => {
        const running = await start(withFlag(defaultFeatureSet(), feature, false));
        for (const [method, path] of routes) {
          const reply = await call(running, method, path);
          expect(isDisabledReply(reply, feature), `${method} ${path} -> ${reply.status}`).toBe(true);
        }
        for (const other of GATED.filter((item) => item.feature !== feature)) {
          const [method, path] = other.routes[0] ?? ['GET', '/'];
          const reply = await call(running, method, path);
          expect(reply.body?.error, `${other.feature}: ${method} ${path}`).not.toBe('FEATURE_DISABLED');
        }
        expect((await call(running, 'GET', '/api/features')).status).toBe(200);
      });
    });
  }

  it('covers every prefix of FEATURE_ROUTES (except auth, which requires identity configuration)', () => {
    const gatedFeatures = GATED.map((item) => item.feature);
    const featureRoutesFeatures = Object.keys(FEATURE_ROUTES).filter((f) => f !== 'auth');
    expect(gatedFeatures.sort()).toEqual(featureRoutesFeatures.sort());
  });

  it('all on: nothing is disabled', async () => {
    const running = await start(allOn());
    for (const { routes } of GATED) {
      for (const [method, path] of routes) {
        expect((await call(running, method, path)).body?.error, `${method} ${path}`).not.toBe('FEATURE_DISABLED');
      }
    }
  });

  it('core profile: every gated prefix is disabled, an unknown path is still NOT_FOUND', async () => {
    const running = await start(coreProfile());
    for (const { feature, routes } of GATED) {
      for (const [method, path] of routes) {
        expect(isDisabledReply(await call(running, method, path), feature), `${method} ${path}`).toBe(true);
      }
    }
    expect(await call(running, 'GET', '/api/nothing')).toEqual({ status: 404, body: { error: 'NOT_FOUND' } });
  });

  it('does not reveal a disabled feature for a name that no prefix owns', async () => {
    const running = await start(coreProfile());
    expect((await call(running, 'GET', '/api/issuers')).body).toEqual({ error: 'NOT_FOUND' });
    expect((await call(running, 'GET', '/api/runsheet')).body).toEqual({ error: 'NOT_FOUND' });
  });
});

describe('absent, not skipped', () => {
  it('registers no route of a disabled feature', async () => {
    const features = withFlag(withFlag(defaultFeatureSet(), 'simulation', false), 'api-docs', false);
    const { services } = createSimulationServices({}, { features });
    const { app } = await createApp({ services, features, logger: quietLogger });
    const routes = listRoutes(app);
    expect(routes).toContain('GET /api/features');
    expect(routes).toContain('GET /api/issuer');
    expect(routes.filter((route) => /\/api\/(scenarios|runs|docs|openapi)/.test(route))).toEqual([]);
  });

  it('loads the docs module only when api-docs is on', async () => {
    const loaded = vi.fn();
    vi.resetModules();
    vi.doMock('../../../src/interfaces/http/routes/docs.js', async () => {
      const { Router } = await import('express');
      loaded();
      return { docsRoutes: () => Router() };
    });
    const { createApp: freshCreateApp } = await import('../../../src/interfaces/http/index.js');

    const off = withFlag(defaultFeatureSet(), 'api-docs', false);
    await freshCreateApp({
      services: createSimulationServices({}, { features: off }).services,
      features: off,
      logger: quietLogger,
    });
    expect(loaded).not.toHaveBeenCalled();

    const on = withFlag(defaultFeatureSet(), 'api-docs', true);
    await freshCreateApp({
      services: createSimulationServices({}, { features: on }).services,
      features: on,
      logger: quietLogger,
    });
    expect(loaded).toHaveBeenCalledTimes(1);
  });
});

describe('OpenAPI', () => {
  it('describes GET /api/features and the FEATURE_DISABLED body', async () => {
    const running = await start(defaultFeatureSet());
    const { body } = await call(running, 'GET', '/api/openapi.json');
    const document = body as unknown as { paths: Record<string, unknown>; components: { schemas: Record<string, unknown> } };
    expect(Object.keys(document.paths)).toContain('/api/features');
    expect(Object.keys(document.components.schemas)).toEqual(
      expect.arrayContaining(['FeatureView', 'FeaturesResponse', 'FeatureDisabledBody']),
    );
  });
});

describe('startup banner', () => {
  it('lists the enabled features and the profile on one line', () => {
    expect(formatFeatureBanner(defaultFeatureSet())).toBe('Features: simulation, manual-flow, api-docs (profile: custom)');
    expect(formatFeatureBanner(coreProfile())).toBe('Features: none (profile: core)');
    expect(formatFeatureBanner(allOn())).toBe(`Features: ${FEATURES.join(', ')} (profile: all)`);
  });
});
