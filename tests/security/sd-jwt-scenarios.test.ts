import { afterAll, describe, expect, it } from 'vitest';
import { SCENARIOS } from '../../experiments/scenarios/catalog.js';
import { createSdWorld, SD_NOT_APPLICABLE, SD_SCENARIOS } from '../../experiments/scenarios/sd-jwt.js';
import { createTestRecorder } from './test-recorder.js';
import { measureExecution } from './timed-execution.js';

/**
 * P5 for the SD-JWT baseline (D9). Needs no ZK artifacts, so it runs in `pnpm test`.
 * Every attack is rejected for the stated reason; every honest presentation is accepted.
 */

describe('SD-JWT baseline attack scenarios', () => {
  const world = createSdWorld();
  const reporter = createTestRecorder('security-sd-jwt-scenarios');

  afterAll(async () => {
    await reporter.flush();
  });

  for (const scenario of SD_SCENARIOS) {
    it(`${scenario.id}: ${scenario.kind === 'honest' ? 'accepted' : `rejected (${scenario.reason})`}`, async () => {
      const { result: outcome, durationMs } = await measureExecution(() => scenario.run(world));
      const expectedAccepted = scenario.kind === 'honest';
      const passed = outcome.accepted === expectedAccepted && outcome.reason === scenario.reason;

      reporter.record({
        testId: `sd-jwt:${scenario.id}`,
        passed,
        durationMs,
        error: `Expected ${expectedAccepted ? 'accepted' : 'rejected'}, got ${outcome.accepted ? 'accepted' : 'rejected'}`,
        metadata: {
          scenarioId: scenario.id,
          kind: scenario.kind,
          expectedAccepted,
          actualAccepted: outcome.accepted,
          expectedReason: scenario.reason,
          actualReason: outcome.reason,
        },
      });

      expect(outcome.accepted).toBe(expectedAccepted);
      expect(outcome.reason).toBe(scenario.reason);
    });
  }

  it('accounts for every catalog scenario: covered, SD-specific, or listed as not applicable', () => {
    const covered = new Set(SD_SCENARIOS.map((scenario) => scenario.id));
    const missing = SCENARIOS.map((scenario) => scenario.id).filter((id) => !(covered.has(id) || id in SD_NOT_APPLICABLE));
    const passed = missing.length === 0;

    reporter.record({
      testId: 'sd-jwt-coverage-check',
      passed,
      error: `Missing scenarios: ${missing.join(', ')}`,
      metadata: {
        totalScenarios: SCENARIOS.length,
        coveredScenarios: SD_SCENARIOS.length,
        notApplicableCount: Object.keys(SD_NOT_APPLICABLE).length,
        missingScenarios: missing,
      },
    });

    expect(missing).toEqual([]);
  });
});
