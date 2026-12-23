import type {
  AuthGateway,
  DiplomaFile,
  DiplomaVerdict,
  FeatureGateway,
  HolderGateway,
  IssuerGateway,
  LoginResponse,
  RunGateway,
  VerifierGateway,
} from '@/application';
import {
  type ChallengeView,
  type CredentialView,
  type FeatureView,
  flagsFromViews,
  type IssuerView,
  type Outcome,
  type ProofView,
  type Scenario,
} from '@/domain';
import { type Envelope, get, post } from './client';
import { subscribeToRun } from './sse';

/** Endpoints are listed in docs/ui/contract.md. */
export const createHttpIssuer = (): IssuerGateway => ({
  profile: () => get<IssuerView>('/api/issuer'),
  issued: () => get<readonly CredentialView[]>('/api/issuer/credentials'),
  issue: (input) => post<Envelope<CredentialView, never>>('/api/issuer/credentials', input),
  diploma: (id) => get<Envelope<DiplomaFile, string>>(`/api/issuer/credentials/${encodeURIComponent(id)}/diploma`),
});

export const createHttpHolder = (): HolderGateway => ({
  credentials: () => get<readonly CredentialView[]>('/api/holder/credentials'),
  createProof: (input) => post<Envelope<ProofView, never>>('/api/holder/proofs', input),
});

export const createHttpVerifier = (): VerifierGateway => ({
  verifyDiploma: (pdfBase64) => post<DiplomaVerdict>('/api/verifier/diplomas', { pdfBase64 }),
  challenges: () => get<readonly ChallengeView[]>('/api/verifier/challenges'),
  issueChallenge: (input) => post<ChallengeView>('/api/verifier/challenges', input),
  verify: (input) => post<Outcome & { durationMs: number }>('/api/verifier/verifications', input),
});

export const createHttpRuns = (): RunGateway => ({
  scenarios: () => get<readonly Scenario[]>('/api/scenarios'),
  start: (input) => post<{ runId: string }>('/api/runs', input),
  subscribe: subscribeToRun,
});

const isFeatureView = (value: unknown): value is FeatureView =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as FeatureView).name === 'string' &&
  typeof (value as FeatureView).enabled === 'boolean';

/** `GET /api/features` is public (`{ features: [{ name, enabled }] }`); a malformed answer is a startup failure. */
export const createHttpFeatures = (): FeatureGateway => ({
  features: async () => {
    const body = await get<{ features?: unknown }>('/api/features');
    if (!(Array.isArray(body.features) && body.features.every(isFeatureView))) throw new Error('FEATURES_INVALID_RESPONSE');
    return flagsFromViews(body.features);
  },
});

export const createHttpAuthGateway = (baseUrl: string): AuthGateway => ({
  login: async (username, password) => {
    const response = await post<LoginResponse>(`${baseUrl}/api/auth/login`, { username, password });
    return response.user;
  },

  refresh: async () => {
    const response = await post<LoginResponse>(`${baseUrl}/api/auth/refresh`, {});
    return response.user;
  },

  logout: async () => {
    await post(`${baseUrl}/api/auth/logout`, {});
  },

  getCurrentUser: async () => {
    const response = await get<LoginResponse>(`${baseUrl}/api/auth/me`);
    return response.user;
  },
});
