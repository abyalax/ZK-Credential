import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { listTsFiles, specsOf } from '../../support/layers.js';

const ROOT = join(import.meta.dirname, '../../../');
const _EXPERIMENTS = join(ROOT, 'experiments');

/** Directories that must not import from adapters (G2: harness does not go through adapters). */
const BENCHMARK_DIRECTORIES = ['experiments/benchmarks', 'experiments/configurations'] as const;

/** Forbidden imports for measurement isolation (G2). */
const FORBIDDEN_IMPORTS = ['@zk-credential/server', '@zk-credential/cli', 'identity', 'express', 'jose', 'node:sqlite'] as const;

/** Allowed exceptions (domain/feature, infrastructure/features, and interfaces/composition/features are used for G3). */
const ALLOWED_EXCEPTIONS = ['core/src/domain/feature', 'database/src/features', 'server/src/composition/features'] as const;

describe('G2: measurement isolation - benchmarks do not import adapters', () => {
  for (const dir of BENCHMARK_DIRECTORIES) {
    it(`${dir} does not import from forbidden modules`, () => {
      const violations = listTsFiles(join(ROOT, dir)).flatMap((file) =>
        specsOf(file)
          .filter((spec) =>
            FORBIDDEN_IMPORTS.some(
              (forbidden) => spec.includes(forbidden) && !ALLOWED_EXCEPTIONS.some((allowed) => spec.includes(allowed)),
            ),
          )
          .map((spec) => `${file} -> ${spec}`),
      );
      expect(violations).toEqual([]);
    });
  }
});
