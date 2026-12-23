import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { findImportViolations } from '../../support/architecture-scan.js';

const SRC = join(import.meta.dirname, '../../../src');

/** Layers a given layer must never import from (the dependency rule). */
const forbidden: Record<string, readonly string[]> = {
  shared: ['domain', 'application', 'infrastructure', 'interfaces'],
  domain: ['application', 'infrastructure', 'interfaces'],
  application: ['infrastructure', 'interfaces'],
  infrastructure: ['interfaces'],
};

describe('layer dependency rule', () => {
  for (const [layer, banned] of Object.entries(forbidden)) {
    it(`${layer} does not import from ${banned.join(', ')}`, () => {
      const violations = findImportViolations(
        join(SRC, layer),
        (spec) => spec.startsWith('.') && banned.some((b) => new RegExp(`(^|/)${b}(/|$)`).test(spec)),
      );
      expect(violations).toEqual([]);
    });
  }

  it('domain does not import node built-ins or packages', () => {
    const violations = findImportViolations(join(SRC, 'domain'), (spec) => !spec.startsWith('.'));
    expect(violations).toEqual([]);
  });
});
