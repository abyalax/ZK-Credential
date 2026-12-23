import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { findImportViolations } from '../../support/architecture-scan.js';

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

describe('G1: no flags in core path', () => {
  for (const dir of CORE_DIRECTORIES) {
    it(`${dir} does not import from feature module`, () => {
      const violations = findImportViolations(join(SRC, dir), (spec) => spec.includes('feature'));
      expect(violations).toEqual([]);
    });
  }
});
