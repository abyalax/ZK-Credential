import type { ProofEngine } from '@zk-credential/core/src/application/index.js';
import type { Address, PublicClient } from 'viem';
import type { CircuitVariant } from '../engine/circuit-variants.js';
import { checkProofContent } from '../engine/proof-payload.js';
import { toVerifyCredentialArgs } from './groth16-calldata.js';

const credentialVerifierAbi = [
  {
    type: 'error',
    name: 'UntrustedIssuer',
    inputs: [{ name: 'issuerKeyHash', type: 'uint256' }],
  },
  {
    type: 'function',
    name: 'verifyCredential',
    stateMutability: 'view',
    inputs: [
      { name: 'pA', type: 'uint256[2]' },
      { name: 'pB', type: 'uint256[2][2]' },
      { name: 'pC', type: 'uint256[2]' },
      { name: 'pubSignals', type: 'uint256[4]' },
    ],
    outputs: [{ name: '', type: 'bool' }],
  },
] as const;

export interface OnChainProofEngineOptions {
  /** Produces proofs off-chain (snarkjs). Must use the same circuit variant as the contract. */
  readonly generator: ProofEngine;
  /** The circuit variant whose public signals the contract expects (the `full` variant). */
  readonly variant: CircuitVariant;
  readonly publicClient: PublicClient;
  readonly credentialVerifierAddress: Address;
}

/** A contract revert (e.g. `UntrustedIssuer`) is a rejection; transport errors are not. */
const isContractRevert = (error: unknown): boolean => {
  const pending: unknown[] = [error];
  const visited = new Set<object>();
  while (pending.length > 0) {
    const current = pending.pop();
    if (typeof current !== 'object' || current === null || visited.has(current)) continue;
    visited.add(current);
    const candidate = current as { readonly name?: unknown; readonly errorName?: unknown; readonly cause?: unknown };
    if (candidate.name === 'ContractFunctionRevertedError' || typeof candidate.errorName === 'string') return true;
    if (candidate.cause) pending.push(candidate.cause);
    if ('data' in current) pending.push((current as { readonly data?: unknown }).data);
  }
  return false;
};

/**
 * `ProofEngine` whose verification goes through `CredentialVerifier` on the local chain.
 * Proving stays off-chain. Claims are first checked against the payload's public signals, exactly
 * like the snarkjs engine, so a relabelled claim is rejected before it reaches the chain.
 */
export const createOnChainProofEngine = ({
  generator,
  variant,
  publicClient,
  credentialVerifierAddress,
}: OnChainProofEngineOptions): ProofEngine => ({
  generate: (input) => generator.generate(input),
  async verify(proof) {
    const content = await checkProofContent(variant, proof);
    if (!content) return false;

    let args: ReturnType<typeof toVerifyCredentialArgs>;
    try {
      args = toVerifyCredentialArgs(content);
    } catch {
      return false;
    }
    try {
      return await publicClient.readContract({
        address: credentialVerifierAddress,
        abi: credentialVerifierAbi,
        functionName: 'verifyCredential',
        args: [args.pA, args.pB, args.pC, args.pubSignals],
      });
    } catch (error) {
      if (isContractRevert(error)) return false;
      throw error;
    }
  },
});
