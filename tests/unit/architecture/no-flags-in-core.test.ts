import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(import.meta.dirname, '../../../src');

/** Directories that must never import from the feature module (G1: no flags in core path). */
const CORE_DIRECTORIES = [
  'domain/credential',
  'domain/proof',
  'domain/holder',
  'domain/issuer',
  'domain/verification',
  'infrastructure/proof-system',
  'infrastructure/cryptography',
  'infrastructure/chain',
  'application/use-cases',
] as const;

const listFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    return statSync(path).isDirectory() ? listFiles(path) : path.endsWith('.ts') ? [path] : [];
  });

const importsOf = (file: string): string[] =>
  [...readFileSync(file, 'utf8').matchAll(/from\s+'([^']+)'/g)].map((match) => match[1] ?? '');

describe('G1: no flags in core path', () => {
  for (const dir of CORE_DIRECTORIES) {
    it(`${dir} does not import from feature module`, () => {
      const fullPath = join(SRC, dir);
      const violations = listFiles(fullPath).flatMap((file) =>
        importsOf(file)
          .filter((spec) => spec.includes('feature'))
          .map((spec) => `${file} -> ${spec}`),
      );
      expect(violations).toEqual([]);
    });
  }
});
