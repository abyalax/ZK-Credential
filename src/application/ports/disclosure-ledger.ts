import type { CredentialId, GpaKnowledge } from '../../domain/index.js';

/** What `DisclosureLedger.update` does with the current knowledge: keep it, or store a narrower one. */
export interface DisclosureUpdate<T> {
  /** Knowledge to persist. Omit to leave the stored value unchanged. */
  readonly next?: GpaKnowledge;
  readonly result: T;
}

/**
 * Holder-side record of how much the answers given for one credential already reveal about its GPA
 * (see `domain/credential/disclosure.ts`). It is keyed by credential, not by verifier.
 */
export interface DisclosureLedger {
  /**
   * Atomic read-modify-write: `decide` gets the stored knowledge (`INITIAL_GPA_KNOWLEDGE` for a
   * credential not seen before), and two calls on one ledger never interleave, so two concurrent
   * requests cannot both pass the check against the same old knowledge.
   */
  update: <T>(credentialId: CredentialId, decide: (current: GpaKnowledge) => DisclosureUpdate<T>) => Promise<T>;
}
