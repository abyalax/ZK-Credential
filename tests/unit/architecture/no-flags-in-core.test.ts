import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { listTsFiles, REPO_ROOT, specsOf } from '../../support/layers.js';

/** Directories that must never import from the feature module (G1: no flags in core path). */
const CORE_DIRECTORIES = [
  'packages/core/src/domain/credential',
  'packages/core/src/domain/proof',
  'packages/core/src/domain/holder',
  'packages/core/src/domain/issuer',
  'packages/core/src/domain/verification',
  'packages/proof-system/src/engine',
  'packages/cryptography/src/credentials',
  'packages/proof-system/src/chain',
  'packages/core/src/application/use-cases',
] as const;

describe('G1: no flags in core path', () => {
  for (const dir of CORE_DIRECTORIES) {
    it(`${dir} does not import from feature module`, () => {
      const files = listTsFiles(join(REPO_ROOT, dir));
      const violations = files.flatMap((file) =>
        specsOf(file)
          .filter((spec) => spec.includes('feature'))
          .map((spec) => `${file} -> ${spec}`),
      );
      expect(violations).toEqual([]);
    });
  }
});
