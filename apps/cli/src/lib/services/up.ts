import { setTimeout as delay } from 'node:timers/promises';
import type { CliIo } from '../../context.js';
import type { ServiceName } from './definitions.js';
import { createSupervisor, type Supervisor } from './supervisor.js';
import { runScripts, TASKS } from './tasks.js';

interface Startup {
  readonly supervisor: Supervisor;
  readonly names: readonly ServiceName[];
  readonly deploy: boolean;
  readonly signal: AbortSignal;
  readonly io: CliIo;
}

/** False when a service or the deployment failed; an interrupt is not a failure. */
const startAll = async ({ supervisor, names, deploy, signal, io }: Startup): Promise<boolean> => {
  for (const name of names) {
    if (signal.aborted) break;
    const result = await supervisor.start(name);
    if (result !== 'ready') {
      if (!signal.aborted) io.stderr(`${name}: ${result}`);
      return signal.aborted;
    }
    // Deploy right after the chain, so the server starts with the new addresses in `.env`.
    if (deploy && name === 'chain') {
      const scripts = TASKS.find((task) => task.name === 'deploy')?.scripts ?? [];
      if ((await runScripts(scripts, signal)) !== 0) return signal.aborted;
    }
  }
  return true;
};

/** Non-interactive `up`: prefixed logs in the foreground until Ctrl+C or every service has exited. */
export const runUp = async (names: readonly ServiceName[], deploy: boolean, io: CliIo): Promise<number> => {
  const supervisor = createSupervisor(io.stdout);
  const abort = new AbortController();
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(signal, () => abort.abort());
  process.on('exit', supervisor.killAll);

  const started = await startAll({ supervisor, names, deploy, signal: abort.signal, io });
  while (started && !abort.signal.aborted && supervisor.running().length > 0) await delay(250);
  const interrupted = abort.signal.aborted;
  await supervisor.stopAll();
  return started && interrupted ? 0 : 1;
};
