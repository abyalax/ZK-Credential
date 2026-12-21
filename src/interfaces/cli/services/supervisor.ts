import type { ChildProcess } from 'node:child_process';
import { connect } from 'node:net';
import { createInterface } from 'node:readline';
import { setTimeout as delay } from 'node:timers/promises';
import { styleText } from 'node:util';
import { SERVICES, type ServiceDefinition, type ServiceName } from './definitions.js';
import { killTree, spawnScript } from './process-tree.js';

export type StartResult = 'ready' | 'already-running' | 'port-busy' | 'exited' | 'timeout';
export type ServiceState = 'stopped' | 'starting' | 'ready';

export interface Supervisor {
  /** Resolves once the service accepts connections, or says why it does not. */
  readonly start: (name: ServiceName) => Promise<StartResult>;
  /** Returns false when the service was not running. */
  readonly stop: (name: ServiceName) => Promise<boolean>;
  readonly stopAll: () => Promise<void>;
  /** Synchronous last resort for `process.on('exit')`. */
  readonly killAll: () => void;
  readonly state: (name: ServiceName) => ServiceState;
  readonly running: () => ServiceName[];
  readonly recentLogs: (name: ServiceName, count: number) => readonly string[];
  readonly setMuted: (name: ServiceName, muted: boolean) => void;
}

interface Running {
  readonly child: ChildProcess;
  readonly closed: Promise<void>;
  ready: boolean;
}

const COLORS = { chain: 'yellow', server: 'cyan', web: 'magenta' } as const;
const LOG_LIMIT = 500;
const READY_TIMEOUT_MS = 120_000;
const KILL_AFTER_MS = 5000;

const canConnect = (port: number, host: string): Promise<boolean> =>
  new Promise((resolve) => {
    const socket = connect({ port, host });
    const done = (open: boolean): void => {
      socket.destroy();
      resolve(open);
    };
    socket.setTimeout(500, () => done(false));
    socket.once('connect', () => done(true));
    socket.once('error', () => done(false));
  });

/** Vite may listen on ::1 only, the others on 127.0.0.1. */
const isPortOpen = async (port: number): Promise<boolean> => (await canConnect(port, '127.0.0.1')) || canConnect(port, '::1');

const createLogBook = (write: (line: string) => void) => {
  const logs = new Map<ServiceName, string[]>();
  const muted = new Set<ServiceName>();
  return {
    record: (name: ServiceName, line: string): void => {
      const buffer = logs.get(name) ?? [];
      buffer.push(line);
      if (buffer.length > LOG_LIMIT) buffer.shift();
      logs.set(name, buffer);
      if (!muted.has(name)) write(`${styleText(COLORS[name], `[${name}]`)} ${line}`);
    },
    recentLogs: (name: ServiceName, count: number): readonly string[] => (logs.get(name) ?? []).slice(-count),
    setMuted: (name: ServiceName, value: boolean): void => {
      if (value) muted.add(name);
      else muted.delete(name);
    },
  };
};

const waitUntilReady = async (port: number, running: Running, alive: () => boolean): Promise<StartResult> => {
  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (alive()) {
    if (await isPortOpen(port)) {
      running.ready = true;
      return 'ready';
    }
    if (Date.now() > deadline) return 'timeout';
    await delay(250);
  }
  return 'exited';
};

export const createSupervisor = (write: (line: string) => void): Supervisor => {
  const processes = new Map<ServiceName, Running>();
  const { record, recentLogs, setMuted } = createLogBook(write);

  const launch = ({ name, script }: ServiceDefinition): Running => {
    const child = spawnScript(script, 'pipe');
    for (const stream of [child.stdout, child.stderr]) {
      if (stream) createInterface({ input: stream }).on('line', (line) => record(name, line));
    }
    const closed = new Promise<void>((resolve) => {
      child.once('error', (error) => record(name, `failed to start: ${error.message}`));
      child.once('close', (code, signal) => {
        processes.delete(name);
        record(name, `exited (${signal ?? code})`);
        resolve();
      });
    });
    const running: Running = { child, closed, ready: false };
    processes.set(name, running);
    return running;
  };

  const stop = async (name: ServiceName): Promise<boolean> => {
    const running = processes.get(name);
    if (!running) return false;
    killTree(running.child);
    const force = setTimeout(() => killTree(running.child, 'SIGKILL'), KILL_AFTER_MS);
    await running.closed;
    clearTimeout(force);
    return true;
  };

  return {
    start: async (name) => {
      if (processes.has(name)) return 'already-running';
      const definition = SERVICES.find((service) => service.name === name) as ServiceDefinition;
      const port = definition.port();
      if (await isPortOpen(port)) return 'port-busy';
      const running = launch(definition);
      return waitUntilReady(port, running, () => processes.get(name) === running);
    },
    stop,
    stopAll: async () => {
      // Reverse start order: web, server, chain.
      for (const { name } of [...SERVICES].reverse()) await stop(name);
    },
    killAll: () => {
      for (const { child } of processes.values()) killTree(child, 'SIGKILL');
    },
    state: (name) => {
      const running = processes.get(name);
      if (!running) return 'stopped';
      return running.ready ? 'ready' : 'starting';
    },
    running: () => SERVICES.map(({ name }) => name).filter((name) => processes.has(name)),
    recentLogs,
    setMuted,
  };
};
