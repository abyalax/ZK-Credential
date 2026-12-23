import type { Container } from '@/application';
import type { Recording } from '@/domain';
import {
  createHttpAuthGateway,
  createHttpFeatures,
  createHttpHolder,
  createHttpIssuer,
  createHttpRuns,
  createHttpVerifier,
} from './http/http-gateways';
import { createStaticAuthGateway } from './mock/mock-auth-gateway';
import { createStaticFeatures } from './mock/mock-features';
import { createMockHolder, createMockIssuer, createMockState, createMockVerifier } from './mock/mock-manual-gateways';
import { createMockRunGateway } from './mock/mock-run-gateway';
import { loadRecordings } from './recorded/load-recordings';
import { createReplayRuns } from './recorded/replay-runs';

export type ApiMode = 'mock' | 'http' | 'replay';

/** `featureOverrides` is `VITE_FEATURES`; it only affects `mock` and `replay`, because `http` asks the server. */
export const createContainer = (mode: 'mock' | 'http', featureOverrides = ''): Container => {
  if (mode === 'http') {
    return {
      mode,
      issuer: createHttpIssuer(),
      holder: createHttpHolder(),
      verifier: createHttpVerifier(),
      runs: createHttpRuns(),
      features: createHttpFeatures(),
      auth: createHttpAuthGateway(''),
    };
  }
  const state = createMockState();
  return {
    mode,
    issuer: createMockIssuer(state),
    holder: createMockHolder(state),
    verifier: createMockVerifier(state),
    runs: createMockRunGateway(),
    features: createStaticFeatures(featureOverrides),
    auth: createStaticAuthGateway(),
  };
};

const replayOnly = (): Promise<never> => Promise.reject(new Error('REPLAY_MODE'));

/** Replay serves the simulator only; the role pages need a live server, so their gateways refuse. */
export const createReplayContainer = (recordings: readonly Recording[], featureOverrides = ''): Container => ({
  mode: 'replay',
  recordedAt:
    recordings
      .map((recording) => recording.recordedAt)
      .sort((a, b) => a.localeCompare(b))
      .at(-1) ?? '',
  issuer: { profile: replayOnly, issued: replayOnly, issue: replayOnly, diploma: replayOnly },
  holder: { credentials: replayOnly, createProof: replayOnly },
  verifier: { challenges: replayOnly, issueChallenge: replayOnly, verify: replayOnly, verifyDiploma: replayOnly },
  runs: createReplayRuns(recordings),
  features: createStaticFeatures(featureOverrides),
  auth: createStaticAuthGateway(),
});

/** Builds the container for `mode`; only `replay` does I/O (it fetches the recordings under `/recordings`). */
export const bootstrapContainer = async (mode: ApiMode, featureOverrides = ''): Promise<Container> =>
  mode === 'replay' ? createReplayContainer(await loadRecordings(), featureOverrides) : createContainer(mode, featureOverrides);
