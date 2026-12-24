import { ROLE_GRANTS } from '@zk-credential/core/src/domain/identity/permission.js';
import { can, PERMISSIONS, ROLES } from '@zk-credential/core/src/domain/index.js';
import { describe, expect, it } from 'vitest';

describe('can', () => {
  for (const role of ROLES) {
    it(`matches the role policy for ${role}`, () => {
      for (const permission of PERMISSIONS) {
        expect(can(role, permission)).toBe(ROLE_GRANTS[role].has(permission));
      }
    });
  }

  it('keeps admin away from credentials, which may carry names and student identifiers', () => {
    expect(can('admin', 'credential:issue')).toBe(false);
    expect(can('admin', 'credential:list-issued')).toBe(false);
    expect(can('admin', 'holder:credential:read')).toBe(false);
  });

  it('lets an issuer issue credentials but never run verifications', () => {
    expect(can('issuer', 'credential:issue')).toBe(true);
    expect(can('issuer', 'verification:run')).toBe(false);
  });
});
