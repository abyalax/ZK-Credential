import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(import.meta.dirname, '../../../');
const _EXPERIMENTS = join(ROOT, 'experiments');

/** Directories that must not import from adapters (G2: harness does not go through adapters). */
const BENCHMARK_DIRECTORIES = ['experiments/benchmarks', 'experiments/configurations'] as const;

/** Forbidden imports for measurement isolation (G2). */
const FORBIDDEN_IMPORTS = ['interfaces/', 'identity', 'express', 'jose', 'node:sqlite'] as const;

/** Allowed exceptions (domain/feature, infrastructure/features, and interfaces/composition/features are used for G3). */
const ALLOWED_EXCEPTIONS = ['domain/feature', 'infrastructure/features', 'interfaces/composition/features'] as const;

const listFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    return statSync(path).isDirectory() ? listFiles(path) : path.endsWith('.ts') ? [path] : [];
  });

const importsOf = (file: string): string[] =>
  [...readFileSync(file, 'utf8').matchAll(/from\s+'([^']+)'/g)].map((match) => match[1] ?? '');

describe('G2: measurement isolation - benchmarks do not import adapters', () => {
  for (const dir of BENCHMARK_DIRECTORIES) {
    it(`${dir} does not import from forbidden modules`, () => {
      const fullPath = join(ROOT, dir);
      const violations = listFiles(fullPath).flatMap((file) =>
        importsOf(file)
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
