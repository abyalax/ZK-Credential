import type { Challenge, ChallengeStatus, VerifierId } from '../../domain/index.js';
import { challengeStatus } from '../../domain/index.js';
import type { ChallengeStore, Clock } from '../ports/index.js';

export interface ListChallengesDeps {
  readonly challenges: ChallengeStore;
  readonly clock: Clock;
}

export interface ChallengeListing {
  readonly challenge: Challenge;
  readonly status: ChallengeStatus;
}

export interface ListChallengesFilter {
  /** Keep only the challenges issued for this verifier. */
  readonly verifierId?: VerifierId;
}

/** Verifier side: every challenge, newest first, with its status computed at the current time. */
export const makeListChallenges =
  (deps: ListChallengesDeps) =>
  async (filter: ListChallengesFilter = {}): Promise<readonly ChallengeListing[]> => {
    const now = deps.clock.now();
    const stored = await deps.challenges.list();
    return stored
      .filter((entry) => filter.verifierId === undefined || entry.challenge.verifierId === filter.verifierId)
      .map((entry) => ({ challenge: entry.challenge, status: challengeStatus(entry, now) }))
      .sort((a, b) => b.challenge.issuedAt - a.challenge.issuedAt);
  };
