import type { RunGateway } from '@/application';
import { isApplicable } from '@/domain';
import { createRunIds, createRunSlot, playRun, registerRun } from '../run-timeline';
import { MOCK_SCENARIOS } from './catalog';
import { buildRunScript } from './run-script';

export const createMockRunGateway = (): RunGateway => {
  const nextRunId = createRunIds('mock-run');
  const slot = createRunSlot();
  const pending = new Map<string, { configuration: Parameters<typeof buildRunScript>[0]; scenarioId: string }>();

  return {
    scenarios: () => Promise.resolve(MOCK_SCENARIOS),

    start: ({ configuration, scenarioId }) => {
      const scenario = MOCK_SCENARIOS.find((candidate) => candidate.id === scenarioId);
      if (!scenario) return Promise.reject(new Error(`SCENARIO_UNKNOWN: ${scenarioId}`));
      if (!isApplicable(scenario, configuration)) return Promise.reject(new Error('SCENARIO_NOT_APPLICABLE'));
      return registerRun(slot, nextRunId, pending, { configuration, scenarioId });
    },

    subscribe: (runId, handlers) => {
      const request = pending.get(runId);
      const scenario = MOCK_SCENARIOS.find((candidate) => candidate.id === request?.scenarioId);
      if (!(request && scenario)) {
        handlers.onError('RUN_UNKNOWN');
        return () => undefined;
      }
      const script = buildRunScript(request.configuration, scenario);
      const steps = script.events.map((scripted, seq) => ({
        delayMs: scripted.delayMs,
        emit: () => handlers.onEvent({ ...scripted.event, runId, seq, at: Date.now() }),
      }));
      return playRun({
        steps,
        slot,
        pending,
        runId,
        finish: (totalMs) => {
          handlers.onCompleted({
            runId,
            configuration: request.configuration,
            scenarioId: scenario.id,
            outcome: script.outcome,
            totalMs,
          });
        },
      });
    },
  };
};
