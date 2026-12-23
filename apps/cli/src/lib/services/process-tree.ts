import { type ChildProcess, spawn, spawnSync } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { REPOSITORY_ROOT } from '@zk-credential/server/src/infrastructure.js';
import { inheritedEnv } from './inherited-env.js';

const isWindows = process.platform === 'win32';

/**
 * Runs `pnpm run <script>`. The command string is built from constants only, so `shell: true`
 * (needed for pnpm.cmd on Windows) carries no user input.
 */
export const spawnScript = (script: string, stdio: 'pipe' | 'inherit'): ChildProcess =>
  spawn(`pnpm run ${script}`, {
    cwd: REPOSITORY_ROOT,
    shell: true, // NOSONAR(S4721): constant command
    // POSIX: own process group, so the whole tree (pnpm -> node) can be signalled.
    detached: !isWindows,
    env: stdio === 'pipe' && process.stdout.isTTY ? { ...inheritedEnv, FORCE_COLOR: '1' } : { ...inheritedEnv },
    stdio: ['ignore', stdio, stdio],
  });

/** Resolves once no process of a POSIX group is left; Windows `taskkill` is already synchronous. */
export const treeGone = async (child: ChildProcess, timeoutMs = 5000): Promise<void> => {
  if (isWindows || !child.pid) return;
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      process.kill(-child.pid, 0);
    } catch {
      return;
    }
    await delay(100);
  }
  killTree(child, 'SIGKILL');
};

/** Signals the child and every process it started. */
export const killTree = (child: ChildProcess, signal: NodeJS.Signals = 'SIGTERM'): void => {
  if (!child.pid) return;
  if (isWindows) {
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' }); // NOSONAR(S4036)
    return;
  }
  try {
    process.kill(-child.pid, signal);
  } catch {
    // The group is already gone.
  }
};
