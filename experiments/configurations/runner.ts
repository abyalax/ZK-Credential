import { randomBytes } from 'node:crypto';
import type { Credential, SignedCredential } from '@zk-credential/core/src/domain/index.js';
import { asChallengeValue } from '@zk-credential/core/src/domain/index.js';
import { credentialCommitmentInputs } from '@zk-credential/cryptography/src/credentials/credential-encoding.js';
import {
  parseIssuerPublicKey,
  parseIssuerSignature,
} from '@zk-credential/cryptography/src/credentials/eddsa-credential-signer.js';
import {
  generateSdJwtKeyPair,
  issueSdJwt,
  presentSdJwt,
  verifySdJwtPresentation,
} from '@zk-credential/cryptography/src/sd-jwt/index.js';
import { circuitArtifactPaths } from '@zk-credential/proof-system/src/engine/artifact-paths.js';
import type { PayloadContent } from '@zk-credential/proof-system/src/engine/proof-payload.js';
import { buildEddsa, buildPoseidon } from 'circomlibjs';
import * as snarkjs from 'snarkjs';
import { gpa, verifierA } from '../../tests/support/harness.js';
import { createParties, createScenarioContext, makeSignCredential } from '../scenarios/context.js';
import type { Configuration } from './index.js';

/** What the holder sends to the verifier, plus its serialized sizes. */
export interface Presentation {
  /** Size of the cryptographic proof (ZKP) or of the issuer signature (baseline). */
  readonly proofBytes: number;
  /** Size of everything that crosses the wire (proof + public signals, or credential + signature). */
  readonly payloadBytes: number;
  readonly data: unknown;
}

/** Sync runners (A, SD) and async runners (B1-B4) share one interface; the harness always awaits. */
type Awaitable<T> = T | Promise<T>;

export interface Runner {
  /** R1CS constraints; `undefined` for the baseline, which has no circuit. */
  readonly constraints: number | undefined;
  /**
   * Issuer side: produces one signed credential. Measured separately from presentation, so an
   * implementation must finish the signing before it returns (or before its promise resolves).
   * Never fire and forget: a floating promise would make the harness time only the scheduling.
   */
  readonly issue: () => Awaitable<void>;
  readonly prove: () => Awaitable<Presentation>;
  readonly verify: (presentation: Presentation) => Awaitable<boolean>;
  readonly close: () => Awaitable<void>;
}

const REQUIRED_THRESHOLD = 300;
const byteLength = (value: string): number => Buffer.byteLength(value, 'utf8');

const createZkRunner = async (circuit: NonNullable<Configuration['circuit']>): Promise<Runner> => {
  const ctx = await createScenarioContext(circuit);
  const session = ctx.session();
  const challenge = (await session.issueChallenge({ verifierId: verifierA })).value.toString();
  const signedCredential = await ctx.signCredential();
  const info = await snarkjs.r1cs.info(circuitArtifactPaths(circuit).r1cs);

  return {
    constraints: info.nConstraints,
    issue: async () => {
      await ctx.signCredential();
    },
    async prove() {
      const proof = await ctx.engine.generate({
        signedCredential,
        holderPrivateKey: ctx.owner.privateKey,
        request: {
          verifierId: verifierA,
          challenge: asChallengeValue(challenge),
          gpaThreshold: gpa(REQUIRED_THRESHOLD),
        },
      });
      const content = JSON.parse(proof.payload) as PayloadContent;
      return {
        proofBytes: byteLength(JSON.stringify(content.proof)),
        payloadBytes: byteLength(proof.payload),
        data: proof,
      };
    },
    // Pure cryptographic verification: domain preconditions (challenge store, clock) are excluded.
    verify: async ({ data }) => ctx.engine.verify(data as Parameters<typeof ctx.engine.verify>[0]),
    close: ctx.close,
  };
};

/**
 * Configuration A: the holder discloses the whole credential and the verifier checks the issuer's
 * EdDSA-Poseidon signature over its commitment, then applies the GPA policy in the clear.
 */
const createBaselineRunner = async (): Promise<Runner> => {
  const [eddsa, poseidon, parties] = await Promise.all([buildEddsa(), buildPoseidon(), createParties()]);
  const signed: SignedCredential = await makeSignCredential(parties)();
  const trustedIssuerKey = parties.issuer.publicKey;

  return {
    constraints: undefined,
    issue: async () => {
      await makeSignCredential(parties)();
    },
    prove() {
      const payload = JSON.stringify({
        credential: signed.credential,
        signature: signed.signature,
      });
      return {
        proofBytes: byteLength(signed.signature),
        payloadBytes: byteLength(payload),
        data: payload,
      };
    },
    verify({ data }) {
      const disclosed = JSON.parse(data as string) as { credential: Credential; signature: string };
      const { F } = eddsa;
      const { R8x, R8y, S } = parseIssuerSignature(disclosed.signature);
      const [Ax, Ay] = parseIssuerPublicKey(trustedIssuerKey);
      const commitment = poseidon(credentialCommitmentInputs(disclosed.credential));
      const signatureValid = eddsa.verifyPoseidon(commitment, { R8: [F.e(R8x), F.e(R8y)], S }, [F.e(Ax), F.e(Ay)]);
      return signatureValid && disclosed.credential.gpa >= REQUIRED_THRESHOLD;
    },
    close: () => {},
  };
};

const SD_ISSUER = 'issuer-p6';

/**
 * Configuration SD (D8, D9): SD-JWT with key binding. The holder reveals the GPA claim only, so the
 * verifier learns the exact GPA (not just "GPA >= threshold") and applies the policy in the clear.
 * `proofBytes` counts the issuer signature plus the key-binding JWT.
 */
const createSdJwtRunner = (): Promise<Runner> => {
  const issuerKeys = generateSdJwtKeyPair();
  const holderKeys = generateSdJwtKeyPair();
  const trustedIssuers = new Map([[SD_ISSUER, issuerKeys.publicKey]]);
  const claims = {
    id: 'p6-credential',
    studentNumber: '2210001',
    fullName: 'P6 Test Student',
    degree: 'S.Kom.',
    graduationDate: '2026-08-20',
    gpa: 375,
    issuedAt: 1_700_000_000_000,
  };
  const issueOnce = () =>
    issueSdJwt({
      issuer: SD_ISSUER,
      issuerPrivateKey: issuerKeys.privateKey,
      holderPublicKey: holderKeys.publicKey,
      claims,
      issuedAt: 1_700_000_000,
    });
  const sdJwt = issueOnce();

  return Promise.resolve({
    constraints: undefined,
    issue: () => {
      issueOnce();
    },
    prove() {
      const presentation = presentSdJwt({
        sdJwt,
        disclose: ['gpa'],
        holderPrivateKey: holderKeys.privateKey,
        nonce: randomBytes(31).toString('hex'),
        audience: verifierA,
        issuedAt: 1_700_000_100,
      });
      const parts = presentation.split('~');
      const issuerSignature = (parts[0] ?? '').split('.')[2] ?? '';
      return {
        proofBytes: byteLength(issuerSignature) + byteLength(parts.at(-1) ?? ''),
        payloadBytes: byteLength(presentation),
        data: presentation,
      };
    },
    verify({ data }) {
      const presentation = data as string;
      const keyBinding = JSON.parse(Buffer.from(presentation.split('~').at(-1)?.split('.')[1] ?? '', 'base64url').toString()) as {
        nonce: string;
      };
      const result = verifySdJwtPresentation({
        presentation,
        trustedIssuers,
        expectedAudience: verifierA,
        expectedNonce: keyBinding.nonce,
      });
      return result.ok && Number(result.value.disclosed.gpa) >= REQUIRED_THRESHOLD;
    },
    close: () => {},
  });
};

export const createRunner = async (configuration: Configuration): Promise<Runner> => {
  if (configuration.id === 'SD') {
    return createSdJwtRunner();
  }
  if (configuration.circuit) {
    return createZkRunner(configuration.circuit);
  }
  return createBaselineRunner();
};
