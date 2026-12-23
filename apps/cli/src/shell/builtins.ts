import { isServiceName, resolveServices, SERVICE_NAMES, SERVICES, type ServiceName } from '../lib/services/definitions.js';
import type { StartResult, Supervisor } from '../lib/services/supervisor.js';
import { TASKS } from '../lib/services/tasks.js';
import type { Entry } from './search.js';

/** Shell-only entries: they act on the services this shell owns. */
export const BUILTINS: readonly Entry[] = [
  { name: 'start', description: 'Start services: [chain|server|web|all]' },
  { name: 'stop', description: 'Stop services: [chain|server|web|all]' },
  { name: 'restart', description: 'Restart services: [chain|server|web|all]' },
  { name: 'status', description: 'Show service status and ports' },
  { name: 'logs', description: 'Show recent logs: <service> [lines]' },
  { name: 'mute', description: 'Hide live logs of a service: <service>' },
  { name: 'unmute', description: 'Show live logs of a service again: <service>' },
  ...TASKS.map(({ name, description }) => ({ name, description })),
  { name: 'exit', description: 'Stop all services and quit' },
];

const MESSAGES: Readonly<Record<StartResult, string>> = {
  ready: 'ready',
  'already-running': 'already running',
  'port-busy': 'port already in use by a process outside this shell',
  exited: 'exited during startup (see logs)',
  timeout: 'not ready after 120 s (see logs)',
};

export interface ServiceActions {
  readonly supervisor: Supervisor;
  readonly write: (line: string) => void;
}

const start = (names: readonly ServiceName[], { supervisor, write }: ServiceActions): void => {
  // In the background so the prompt stays usable; in order, so the chain is up before the server.
  const run = async (): Promise<void> => {
    for (const name of names) {
      const result = await supervisor.start(name);
      write(`${name}: ${MESSAGES[result]}`);
      if (result === 'exited') return;
    }
  };
  run().catch((error: unknown) => write(`start failed: ${String(error)}`));
};

const stop = async (names: readonly ServiceName[], { supervisor, write }: ServiceActions): Promise<void> => {
  for (const name of [...names].reverse()) write(`${name}: ${(await supervisor.stop(name)) ? 'stopped' : 'not running'}`);
};

const single = (name: string, args: readonly string[], { supervisor, write }: ServiceActions): void => {
  const [service = '', count] = args;
  if (!isServiceName(service)) {
    write(`Usage: ${name} <${SERVICE_NAMES.join('|')}>`);
  } else if (name === 'logs') {
    const lines = supervisor.recentLogs(service, Number(count) || 40);
    write(lines.length > 0 ? lines.join('\n') : `No logs for ${service}`);
  } else {
    supervisor.setMuted(service, name === 'mute');
  }
};

/** Returns false when `name` is not a service action. */
export const runBuiltin = async (name: string, args: readonly string[], actions: ServiceActions): Promise<boolean> => {
  const { supervisor, write } = actions;
  if (name === 'status') {
    for (const { name: service, port } of SERVICES)
      write(`${service.padEnd(8)}${supervisor.state(service).padEnd(10)}:${port()}`);
    return true;
  }
  if (name === 'logs' || name === 'mute' || name === 'unmute') {
    single(name, args, actions);
    return true;
  }
  if (name !== 'start' && name !== 'stop' && name !== 'restart') return false;
  const names = resolveServices(args);
  if (!names) {
    write(`Services are: ${SERVICE_NAMES.join(', ')}, all`);
    return true;
  }
  if (name !== 'start') await stop(names, actions);
  if (name !== 'stop') start(names, actions);
  return true;
};
