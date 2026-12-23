import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { type Layer, layerOfSpec, listTsFiles, REPO_ROOT, specsOf } from '../../support/layers.js';

/** Layers a given layer must never import from (the dependency rule). */
const forbidden: Record<Layer, readonly Layer[]> = {
  shared: ['domain', 'application', 'infrastructure', 'interfaces'],
  domain: ['application', 'infrastructure', 'interfaces'],
  application: ['infrastructure', 'interfaces'],
  infrastructure: ['interfaces'],
  interfaces: [],
  external: [],
};

/** Folder(s) that implement each layer. Every folder must exist and contain files. */
const LAYER_DIRS: Partial<Record<Layer, readonly string[]>> = {
  shared: ['packages/shared/src'],
  domain: ['packages/core/src/domain'],
  application: ['packages/core/src/application'],
  infrastructure: ['packages/cryptography/src', 'packages/proof-system/src', 'packages/database/src', 'packages/dashboard/src'],
  interfaces: ['apps/cli/src', 'apps/server/src'],
};

const violationsIn = (layer: Layer, dirs: readonly string[], banned: readonly Layer[]): string[] =>
  dirs.flatMap((dir) =>
    listTsFiles(join(REPO_ROOT, dir)).flatMap((file) =>
      specsOf(file)
        .filter((spec) => banned.includes(layerOfSpec(file, spec)))
        .map((spec) => `${layer}: ${file} -> ${spec}`),
    ),
  );

describe('layer dependency rule', () => {
  for (const [layer, banned] of Object.entries(forbidden) as [Layer, readonly Layer[]][]) {
    const dirs = LAYER_DIRS[layer];
    if (!dirs || banned.length === 0) continue;
    it(`${layer} does not import from ${banned.join(', ')}`, () => {
      expect(violationsIn(layer, dirs, banned)).toEqual([]);
    });
  }

  it('domain does not import third-party packages or node built-ins', () => {
    const violations = listTsFiles(join(REPO_ROOT, 'packages/core/src/domain')).flatMap((file) =>
      specsOf(file)
        .filter((spec) => layerOfSpec(file, spec) === 'external')
        .map((spec) => `${file} -> ${spec}`),
    );
    expect(violations).toEqual([]);
  });
});
