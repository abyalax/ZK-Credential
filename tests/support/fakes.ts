import type {
  AccessTokenCodec,
  Clock,
  CredentialSigner,
  PasswordHasher,
  ProofEngine,
  Randomness,
} from '@zk-credential/core/src/application/index.js';
import type { AccessClaims, Issuer, Proof } from '@zk-credential/core/src/domain/index.js';
import {
  asHolderPrivateKey,
  asHolderPublicKey,
  asIssuerId,
  asIssuerPublicKey,
  asIssuerSignature,
  asProofPayload,
} from '@zk-credential/core/src/domain/index.js';
import { err, ok } from '@zk-credential/shared/src/index.js';

/** Test doubles only: nothing here is cryptographically meaningful. */

export const testIssuer: Issuer = {
  id: asIssuerId('issuer-1'),
  name: 'Test University',
  publicKey: asIssuerPublicKey('1:2'),
};

export const testHolderPublicKey = asHolderPublicKey('12345');
export const testHolderPrivateKey = asHolderPrivateKey('holder-1-secret-key');

export interface FakeClock extends Clock {
  advance: (ms: number) => void;
}

export const createFakeClock = (start = 1_700_000_000_000): FakeClock => {
  let current = start;
  return {
    now: () => current,
    advance: (ms) => {
      current += ms;
    },
  };
};

/** Deterministic, unique values; keeps tests reproducible. */
export const createFakeRandomness = (): Randomness => {
  let counter = 0;
  return {
    hex: (bytes) => {
      counter += 1;
      return counter.toString(16).padStart(bytes * 2, '0');
    },
  };
};

export const createFakeSigner = (): CredentialSigner => ({
  sign: async (credential) => asIssuerSignature(`fake-signature:${credential.id}`),
});

export const VALID_PAYLOAD = asProofPayload('fake-proof:valid');
export const FORGED_PAYLOAD = asProofPayload('fake-proof:forged');

/** Accepts only proofs whose payload equals `VALID_PAYLOAD`. */
export const createFakeProofEngine = (issuer: Issuer = testIssuer): ProofEngine => ({
  generate: async ({ request }): Promise<Proof> => ({
    protocol: 'groth16',
    payload: VALID_PAYLOAD,
    publicSignals: {
      issuerPublicKey: issuer.publicKey,
      gpaThreshold: request.gpaThreshold,
      challenge: request.challenge,
      verifierId: request.verifierId,
    },
  }),
  verify: async (proof) => proof.payload === VALID_PAYLOAD,
});

const FAKE_HASH_PREFIX = 'fake-hash:';

/** Reversible, non-cryptographic stand-in for `scrypt-password-hasher`; fast enough for large test suites. */
export const createFakePasswordHasher = (): PasswordHasher => ({
  hash: async (password) => `${FAKE_HASH_PREFIX}${password}`,
  verify: async (password, storedHash) => storedHash === `${FAKE_HASH_PREFIX}${password}`,
});

const FAKE_TOKEN_PREFIX = 'fake-token:';

/** Round-trips claims through JSON with no real signature; keeps application-layer tests independent of `jose`. */
export const createFakeAccessTokenCodec = (): AccessTokenCodec => ({
  sign: async (claims) => `${FAKE_TOKEN_PREFIX}${encodeURIComponent(JSON.stringify(claims))}`,
  verify: async (token) => {
    if (!token.startsWith(FAKE_TOKEN_PREFIX)) return err('ACCESS_TOKEN_INVALID');
    try {
      const claims = JSON.parse(decodeURIComponent(token.slice(FAKE_TOKEN_PREFIX.length))) as AccessClaims;
      return ok(claims);
    } catch {
      return err('ACCESS_TOKEN_INVALID');
    }
  },
});
