import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SCENARIOS } from '../../experiments/scenarios/catalog.js';
import { createScenarioContext, type ScenarioContext } from '../../experiments/scenarios/context.js';
import { expectedAcceptance, type Outcome, VARIANT_NAMES, type VariantName } from '../../experiments/scenarios/types.js';
import { TestLifecycle } from '../support/lifecycle.js';
import { createTestRecorder } from './test-recorder.js';
import { measureExecution } from './timed-execution.js';

const SUITE_NAME = 'security-attack-scenarios';
type Scenario = (typeof SCENARIOS)[number];

const isScenarioPassed = (outcome: Outcome, expected: boolean, scenario: Scenario, variant: VariantName): boolean =>
  outcome.accepted === expected && (variant !== 'full' || outcome.reason === scenario.fullReason);

const verifyAttackCoverage = (outcomes: Map<string, Outcome>, variant: VariantName): void => {
  const open = SCENARIOS.filter((scenario) => scenario.kind === 'attack' && outcomes.get(scenario.id)?.accepted)
    .map((scenario) => scenario.id)
    .sort((a, b) => a.localeCompare(b));

  const listed = SCENARIOS.filter((scenario) => scenario.kind === 'attack' && scenario.openIn.includes(variant))
    .map((scenario) => scenario.id)
    .sort((a, b) => a.localeCompare(b));

  expect(open).toEqual(listed);
  if (variant === 'full') expect(open).toEqual([]);
};

/**
 * P5.1: every scenario runs with real Groth16 proofs against every circuit variant.
 * Needs `pnpm setup:zk` (run by `pnpm test:zk` and `pnpm test:security`).
 */

async function executeScenarios(
  ctx: ScenarioContext,
  variant: VariantName,
  outcomes: Map<string, Outcome>,
  reporter: ReturnType<typeof createTestRecorder>,
): Promise<void> {
  for (const scenario of SCENARIOS) {
    const expected = expectedAcceptance(scenario, variant);
    const { result: outcome, durationMs } = await measureExecution(() => scenario.run(ctx));

    outcomes.set(scenario.id, outcome);

    reporter.record({
      testId: `${variant}:${scenario.id}`,
      passed: isScenarioPassed(outcome, expected, scenario, variant),
      durationMs,
      error: `Expected ${expected ? 'accepted' : 'rejected'}, got ${outcome.accepted ? 'accepted' : 'rejected'}`,
      metadata: {
        scenarioId: scenario.id,
        kind: scenario.kind,
        category: scenario.category,
        variant,
        expectedAccepted: expected,
        actualAccepted: outcome.accepted,
        reason: outcome.reason,
        stage: outcome.stage,
      },
    });
  }
}

describe.each(VARIANT_NAMES)('attack scenarios on the "%s" circuit variant', (variant: VariantName) => {
  let ctx: ScenarioContext;
  const outcomes = new Map<string, Outcome>();

  const reporter = createTestRecorder(SUITE_NAME, { variant });
  const lifecycle = new TestLifecycle();

  beforeAll(async () => {
    ctx = await createScenarioContext(variant);
    lifecycle.track(ctx);

    await executeScenarios(ctx, variant, outcomes, reporter);
  });

  afterAll(async () => {
    await lifecycle.close();
    await reporter.flush();
  });

  describe('scenario acceptance', () => {
    for (const scenario of SCENARIOS) {
      const expected = expectedAcceptance(scenario, variant);

      it(`${scenario.id}: ${expected ? 'accepted' : 'rejected'}`, () => {
        const outcome = outcomes.get(scenario.id);

        if (!outcome) {
          throw new Error(`Missing outcome for scenario "${scenario.id}"`);
        }

        expect(outcome.accepted).toBe(expected);
        if (variant === 'full') {
          expect(outcome.reason).toBe(scenario.fullReason);
        }
      });
    }
  });

  describe('attack coverage', () => {
    it('leaves no attack open in the proposed model, and only listed gaps elsewhere', () => {
      verifyAttackCoverage(outcomes, variant);
    });
  });
});
