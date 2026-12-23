import { resolveScenario } from '@zk-credential/core/src/application/index.js';
import { Router } from 'express';
import { HttpError } from '../http-error.js';
import { parseStartRun } from '../parsing.js';
import type { RunRegistry } from '../runs/run-registry.js';
import { formatMessage, openEventStream } from '../runs/sse.js';
import type { HttpServices } from '../services.js';
import { withPermission } from './with-permission.js';

/** `GET /api/scenarios`, `POST /api/runs`, `GET /api/runs/:id/events`. */
export const runRoutes = (services: HttpServices, runs: RunRegistry): Router => {
  const router = Router();

  // GET /api/scenarios - simulation:run (admin only)
  router.get('/scenarios', withPermission(services, 'simulation:run'), (_req, res) => {
    res.json(services.listScenarios());
  });

  // POST /api/runs - simulation:run (admin only)
  router.post('/runs', withPermission(services, 'simulation:run'), (req, res) => {
    const { configuration, scenarioId } = parseStartRun(req.body);
    const scenario = resolveScenario(scenarioId, configuration);
    if (!scenario.ok) throw new HttpError(400, scenario.error);
    const started = runs.start(({ runId, emit }) =>
      services.runScenario({ runId, configuration, scenario: scenario.value, emit }),
    );
    if (!started.ok) throw new HttpError(409, started.error);
    res.status(202).json({ runId: started.value });
  });

  router.get('/runs/:id/events', (req, res) => {
    const runId = req.params.id;
    if (!runs.has(runId)) throw new HttpError(404, 'RUN_UNKNOWN');
    openEventStream(res);
    const unsubscribe = runs.subscribe(runId, (message) => {
      res.write(formatMessage(message));
      if (message.kind !== 'event') res.end();
    });
    req.on('close', unsubscribe);
  });

  return router;
};
