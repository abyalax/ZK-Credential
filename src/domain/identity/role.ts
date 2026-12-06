/** Single-role assignment: a person who needs several roles uses separate accounts. */
export const ROLES = ['admin', 'issuer', 'holder', 'verifier'] as const;

export type Role = (typeof ROLES)[number];

export const isRole = (value: string): value is Role => (ROLES as readonly string[]).includes(value);
