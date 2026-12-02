import type { Address, Hex } from 'viem';
import type { DisclosurePolicy } from '../../domain/index.js';
import { createDisclosurePolicy } from '../../domain/index.js';
import { DEFAULT_LOCAL_RPC_URL } from '../../infrastructure/index.js';

export interface AppConfig {
  readonly chain: {
    readonly rpcUrl: string;
    readonly issuerRegistryAddress: Address;
    readonly credentialVerifierAddress: Address;
    /** Only needed to register issuers; verification and issuing work without it. */
    readonly registryOwnerPrivateKey?: Hex;
  };
  readonly issuer: {
    readonly id: string;
    readonly name: string;
    /** 32-byte hex BabyJubJub key, provisioned outside git (see docs/protocol/toolchain.md). */
    readonly privateKey: string;
  };
}

const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const PRIVATE_KEY = /^0x[0-9a-fA-F]{64}$/;

type Env = Readonly<Record<string, string | undefined>>;

const required = (env: Env, name: string): string => {
  const value = env[name]?.trim();
  if (!value) throw new TypeError(`Missing environment variable ${name} (see .env.example)`);
  return value;
};

const address = (env: Env, name: string): Address => {
  const value = required(env, name);
  if (!ADDRESS.test(value)) throw new TypeError(`${name} must be a 20-byte hex address`);
  return value as Address;
};

/** Reads the local configuration from environment variables. Fails fast on missing or malformed values. */
export const loadConfig = (env: Env): AppConfig => {
  const ownerKey = env.REGISTRY_OWNER_PRIVATE_KEY?.trim();
  if (ownerKey && !PRIVATE_KEY.test(ownerKey))
    throw new TypeError('REGISTRY_OWNER_PRIVATE_KEY must be a 0x-prefixed 32-byte hex key');
  return {
    chain: {
      rpcUrl: env.CHAIN_RPC_URL?.trim() || DEFAULT_LOCAL_RPC_URL,
      issuerRegistryAddress: address(env, 'ISSUER_REGISTRY_ADDRESS'),
      credentialVerifierAddress: address(env, 'CREDENTIAL_VERIFIER_ADDRESS'),
      ...(ownerKey ? { registryOwnerPrivateKey: ownerKey as Hex } : {}),
    },
    issuer: {
      id: env.ISSUER_ID?.trim() || 'issuer-local',
      name: env.ISSUER_NAME?.trim() || 'Local University',
      privateKey: required(env, 'ISSUER_PRIVATE_KEY'),
    },
  };
};

const integer = (env: Env, name: string, fallback: number): number => {
  const raw = env[name]?.trim();
  if (!raw) return fallback;
  if (!/^\d+$/.test(raw)) throw new TypeError(`${name} must be a non-negative integer`);
  return Number(raw);
};

/**
 * Holder-side cumulative disclosure control (P10). Off unless `ZK_THRESHOLD_STEP` or
 * `ZK_MIN_ANONYMITY_SET` is set, so existing flows keep answering every threshold.
 */
export const loadDisclosurePolicy = (env: Env): DisclosurePolicy | undefined => {
  if (!(env.ZK_THRESHOLD_STEP?.trim() || env.ZK_MIN_ANONYMITY_SET?.trim())) return undefined;
  const policy = createDisclosurePolicy({
    thresholdStep: integer(env, 'ZK_THRESHOLD_STEP', 1),
    minAnonymitySet: integer(env, 'ZK_MIN_ANONYMITY_SET', 1),
  });
  if (!policy.ok) throw new TypeError(`Invalid disclosure policy: ${policy.error}`);
  return policy.value;
};
