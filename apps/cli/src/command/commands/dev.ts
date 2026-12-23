import { CliError } from '../../args.js';
import { resolveServices, SERVICE_NAMES } from '../../lib/services/definitions.js';
// Static import: the environment must be captured before `main.ts` loads `.env`.
import '../../lib/services/inherited-env.js';
import type { Command } from './types.js';

/** Both modules are imported lazily: plain commands never load Clack, Fuse.js or the supervisor. */
export const shell: Command = {
  name: 'shell',
  description: 'Interactive shell: fuzzy command search and services (default for `pnpm cli`)',
  run: async (_args, context) => {
    if (!(process.stdin.isTTY && process.stdout.isTTY)) throw new CliError('`shell` needs an interactive terminal');
    const { runShell } = await import('../../shell/shell.js');
    return runShell(context);
  },
};

export const up: Command = {
  name: 'up',
  description: 'Run services in one terminal: [chain] [server] [web] [--deploy]',
  run: async (args, _context, io) => {
    // `parseArgs` reads `--deploy chain` as deploy="chain", so names are taken from the raw arguments.
    const unknownFlag = args.raw.find((arg) => arg.startsWith('--') && arg !== '--deploy');
    if (unknownFlag) throw new CliError(`Unknown flag: ${unknownFlag}`);
    const names = resolveServices(args.raw.filter((arg) => arg !== '--deploy'));
    if (!names) throw new CliError(`Services are: ${SERVICE_NAMES.join(', ')}, all`);
    const { runUp } = await import('../../lib/services/up.js');
    return runUp(names, args.raw.includes('--deploy'), io);
  },
};
