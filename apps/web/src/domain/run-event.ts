import type {
  RunEvent as CoreRunEvent,
  EventData,
  NodeId,
  StepStatus,
} from '@zk-credential/core/src/application/simulation/run-event.js';
import type { ConfigurationId } from './configuration';
import type { Outcome } from './verification';

export type { EventData, NodeId, StepStatus };

export const NODE_IDS = ['issuer', 'holder', 'verifier', 'contract'] as const satisfies readonly NodeId[];

/** `preconditions.checked` and `issuer.checked` are proposed additions to ui-simulation.md (see docs/ui/contract.md). */
export const KNOWN_STEPS = [
  'credential.issued',
  'challenge.issued',
  'witness.computed',
  'proof.generated',
  'presentation.sent',
  'preconditions.checked',
  'issuer.checked',
  'proof.verified',
  'challenge.consumed',
] as const;
export type KnownStep = (typeof KNOWN_STEPS)[number];

/** The core event with `step` widened to the known steps, for autocomplete; other fields are shared. */
export interface RunEvent extends Omit<CoreRunEvent, 'step'> {
  readonly step: KnownStep | (string & {});
}

/** The only keys an event may carry. Private keys, credential attributes and secrets are never sent. */
export const PUBLIC_DATA_KEYS = [
  'credentialId',
  'issuerId',
  'issuerPublicKey',
  'verifierId',
  'challenge',
  'expiresAt',
  'gpaThreshold',
  'attributesRevealed',
  'proofBytes',
  'publicSignals',
  'gasUsed',
] as const;

export const hasOnlyPublicData = (event: RunEvent): boolean =>
  Object.keys(event.data ?? {}).every((key) => (PUBLIC_DATA_KEYS as readonly string[]).includes(key));

/** Sent once as the last message of a run (`event: run.completed`). */
export interface RunSummary {
  readonly runId: string;
  readonly configuration: ConfigurationId;
  readonly scenarioId: string;
  readonly outcome: Outcome;
  readonly totalMs: number;
}

export const orderBySeq = (events: readonly RunEvent[]): RunEvent[] => [...events].sort((a, b) => a.seq - b.seq);
