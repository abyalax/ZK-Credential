import type {
  ChallengeView,
  ConfigurationId,
  CreateProofError,
  CreateProofInput,
  CredentialView,
  FeatureFlags,
  IssueCredentialError,
  IssueCredentialInput,
  IssuerView,
  Outcome,
  ProofView,
  RunEvent,
  RunSummary,
  Scenario,
  VerifyInput,
} from '@/domain';
import type { Result } from '@/shared';
import type { AuthGateway } from './auth-gateway.js';

export interface DiplomaFile {
  readonly fileName: string;
  readonly pdfBase64: string;
}

export type DiplomaVerdict =
  | {
      readonly valid: true;
      readonly issuer: string;
      readonly fullName: string;
      readonly studentNumber: string;
      readonly degree: string;
      readonly graduationDate: string;
      readonly gpa: number;
    }
  | { readonly valid: false; readonly reason: string };

/** Everything the UI needs from the server. Protocol rejections are normal results, not errors. */
export interface IssuerGateway {
  profile(): Promise<IssuerView>;
  issued(): Promise<readonly CredentialView[]>;
  issue(input: IssueCredentialInput): Promise<Result<CredentialView, IssueCredentialError>>;
  diploma(credentialId: string): Promise<Result<DiplomaFile, string>>;
}

export interface HolderGateway {
  credentials(): Promise<readonly CredentialView[]>;
  createProof(input: CreateProofInput): Promise<Result<ProofView, CreateProofError>>;
}

export interface IssueChallengeInput {
  readonly verifierId: string;
  readonly ttlMs: number;
}

export interface VerifierGateway {
  challenges(): Promise<readonly ChallengeView[]>;
  issueChallenge(input: IssueChallengeInput): Promise<ChallengeView>;
  verifyDiploma(pdfBase64: string): Promise<DiplomaVerdict>;
  verify(input: VerifyInput): Promise<Outcome & { readonly durationMs: number }>;
}

export interface StartRunInput {
  readonly configuration: ConfigurationId;
  readonly scenarioId: string;
}

export interface RunHandlers {
  readonly onEvent: (event: RunEvent) => void;
  readonly onCompleted: (summary: RunSummary) => void;
  readonly onError: (message: string) => void;
}

export interface RunGateway {
  scenarios(): Promise<readonly Scenario[]>;
  start(input: StartRunInput): Promise<{ readonly runId: string }>;
  /** Streams events of one run; returns the unsubscribe function. */
  subscribe(runId: string, handlers: RunHandlers): () => void;
}

/** Which features are on. `http` asks the server (the source of truth); `mock` and `replay` use the build defaults. */
export interface FeatureGateway {
  features(): Promise<FeatureFlags>;
}

export interface Container {
  readonly issuer: IssuerGateway;
  readonly holder: HolderGateway;
  readonly verifier: VerifierGateway;
  readonly runs: RunGateway;
  readonly features: FeatureGateway;
  readonly auth?: AuthGateway;
  readonly mode: 'mock' | 'http' | 'replay';
  /** Replay mode only: ISO date of the newest recording shown, so the UI can say when it was recorded. */
  readonly recordedAt?: string;
}
