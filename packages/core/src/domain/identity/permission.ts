import type { Role } from './role.js';

export const PERMISSIONS = [
  'issuer:read',
  'credential:issue',
  'credential:list-issued',
  'holder:credential:read',
  'proof:create',
  'challenge:issue',
  'challenge:list',
  'verification:run',
  'simulation:run',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

/**
 * Static role-to-permission policy. `admin` intentionally cannot issue or read credentials
 * (which may carry names and student identifiers); it operates the simulator only.
 */
export const ROLE_GRANTS: Readonly<Record<Role, ReadonlySet<Permission>>> = {
  admin: new Set(['issuer:read', 'simulation:run']),
  issuer: new Set(['issuer:read', 'credential:issue', 'credential:list-issued']),
  holder: new Set(['issuer:read', 'holder:credential:read', 'proof:create']),
  verifier: new Set(['issuer:read', 'challenge:issue', 'challenge:list', 'verification:run']),
};

export const can = (role: Role, permission: Permission): boolean => ROLE_GRANTS[role].has(permission);
