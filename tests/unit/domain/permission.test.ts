import { can, PERMISSIONS, ROLES } from '@zk-credential/core/src/domain/index.js';
import { describe, expect, it } from 'vitest';

const expected: Record<string, ReadonlySet<string>> = {
  admin: new Set(['issuer:read', 'simulation:run']),
  issuer: new Set(['issuer:read', 'credential:issue', 'credential:list-issued']),
  holder: new Set(['issuer:read', 'holder:credential:read', 'proof:create']),
  verifier: new Set(['issuer:read', 'challenge:issue', 'challenge:list', 'verification:run']),
};

describe('can', () => {
  for (const role of ROLES) {
    for (const permission of PERMISSIONS) {
      const granted = expected[role]?.has(permission) ?? false;
      it(`${granted ? 'grants' : 'denies'} ${role} -> ${permission}`, () => {
        expect(can(role, permission)).toBe(granted);
      });
    }
  }
});
