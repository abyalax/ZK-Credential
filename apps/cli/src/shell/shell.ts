import { spawn } from 'node:child_process';
import { join } from 'node:path';
import * as p from '@clack/prompts';
import { isEnabled } from '@zk-credential/core/src/domain/feature/index.js';
import { REPOSITORY_ROOT } from '@zk-credential/server/src/infrastructure.js';
import { protocolCommands } from '../command/commands/index.js';
import type { CliContext } from '../context.js';
import { SERVICES } from '../lib/services/definitions.js';
import { inheritedEnv } from '../lib/services/inherited-env.js';
import { createSupervisor, type ServiceState } from '../lib/services/supervisor.js';
import { runScripts, TASKS } from '../lib/services/tasks.js';
import { BUILTINS, runBuiltin, type ServiceActions } from './builtins.js';
import { completeArgs, confirm } from './prompt-args.js';
import { createSearch, type Entry, type Search } from './search.js';
import { createTerminal, type Terminal } from './terminal.js';
import { formatArgv, tokenize } from './tokenize.js';

const MARKS: Readonly<Record<ServiceState, string>> = { stopped: '○', starting: '◐', ready: '●' };

/** Commands that only make sense outside the shell. */
const HIDDEN = new Set(['shell', 'up']);

/** A fresh process per command: isolated, cancellable, and it reads the current `.env`. */
const runCommand = (argv: readonly string[], signal: AbortSignal): Promise<number> =>
  new Promise((resolve) => {
    const main = join(REPOSITORY_ROOT, 'src', 'interfaces', 'cli', 'main.ts');
    const child = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', '--import', 'tsx', main, ...argv], {
      cwd: REPOSITORY_ROOT,
      env: { ...inheritedEnv },
      stdio: ['ignore', 'inherit', 'inherit'],
      signal,
    });
    child.on('error', () => resolve(signal.aborted ? 130 : 1));
    child.on('exit', (code) => resolve(code ?? 130));
  });

interface Session {
  readonly context: CliContext;
  readonly terminal: Terminal;
  readonly actions: ServiceActions;
  readonly entries: readonly Entry[];
  readonly search: Search;
}

/** Runs a child in the foreground while Ctrl+C cancels only that child, never the services. */
const foreground = async (terminal: Terminal, task: (signal: AbortSignal) => Promise<number>): Promise<void> => {
  const abort = new AbortController();
  const stopWatching = terminal.watchInterrupt(() => abort.abort());
  try {
    const code = await task(abort.signal);
    if (code !== 0) terminal.write(code === 2 ? 'Proof rejected (exit 2)' : `Exit code ${code}`);
  } finally {
    stopWatching();
  }
};

/** Holds service logs while Clack draws, so they do not break its frames. */
const asking = async <T>(terminal: Terminal, question: () => Promise<T>): Promise<T> => {
  terminal.hold();
  try {
    return await question();
  } finally {
    terminal.release();
  }
};

const dispatch = async (argv: readonly string[], { context, terminal, actions, entries, search }: Session): Promise<void> => {
  const [name = '', ...args] = argv;
  if (await runBuiltin(name, args, actions)) return;

  const task = TASKS.find((candidate) => candidate.name === name);
  if (task) {
    const message = task.confirm;
    if (message && !(await asking(terminal, () => confirm(message)))) return;
    return foreground(terminal, (signal) => runScripts(task.scripts, signal));
  }

  if (!entries.some((entry) => entry.name === name)) {
    const close = search(name)[0]?.name;
    return terminal.write(`Unknown command: ${name}${close ? ` (did you mean ${close}?)` : ''}`);
  }
  const completed = await asking(terminal, () => completeArgs(argv, context));
  if (!completed) return terminal.write('Cancelled');
  terminal.write(`$ pnpm cli ${formatArgv(completed)}`);
  await foreground(terminal, (signal) => runCommand(completed, signal));
};

export const runShell = async (context: CliContext): Promise<number> => {
  const terminal = createTerminal();
  const supervisor = createSupervisor(terminal.write);
  const commands = protocolCommands.filter(
    ({ name, feature }) => !HIDDEN.has(name) && (!feature || isEnabled(context.features, feature)),
  );
  // Services first: they fill the suggestions of an empty prompt.
  const entries: readonly Entry[] = [...BUILTINS, ...commands];
  const session: Session = {
    context,
    terminal,
    actions: { supervisor, write: terminal.write },
    entries,
    search: createSearch(entries),
  };
  const status = (): string => SERVICES.map(({ name }) => `${MARKS[supervisor.state(name)]} ${name}`).join('  ');

  // Closing the terminal or killing the shell must not leave services behind.
  process.on('exit', supervisor.killAll);
  for (const signal of ['SIGTERM', 'SIGHUP'] as const) process.once(signal, () => process.exit(0));

  p.intro('zk-credential');
  const history: string[] = [];
  for (;;) {
    const line = await terminal.readLine(session.search, history, status);
    const argv = tokenize(line ?? 'exit');
    if (argv[0] === 'exit') break;
    // Lines with a password never enter history.
    if (line && !line.includes('--password') && history.at(-1) !== line) history.push(line);
    try {
      await dispatch(argv, session);
    } catch (error) {
      terminal.write(error instanceof Error ? error.message : String(error));
    }
  }
  await supervisor.stopAll();
  p.outro('Bye');
  return 0;
};
