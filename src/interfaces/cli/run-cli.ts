import { isEnabled } from '../../domain/feature/index.js';
import { CliError, parseArgs } from './args.js';
import { type Command, protocolCommands } from './commands/index.js';
import type { CliContext, CliIo } from './context.js';

export type { CliContext, CliIo } from './context.js';

const help: Command = {
  name: 'help',
  description: 'Show available commands',
  run: async (_args, context, io) => {
    io.stdout(helpText(context?.features));
    return 0;
  },
};

const commands: readonly Command[] = [help, ...protocolCommands];

/** Every registered command name, in help order (used by the operation manifest and the docs tests). */
export const commandNames: readonly string[] = commands.map((command) => command.name);

const helpText = (features?: CliContext['features']): string => {
  const enabledCommands = commands.filter((cmd) => !cmd.feature || (features && isEnabled(features, cmd.feature)));
  const disabledCommands = commands.filter((cmd) => cmd.feature && features && !isEnabled(features, cmd.feature));

  const lines = [
    'zk-credential CLI',
    '',
    'Usage: pnpm cli <command> [--flag value]',
    '',
    'Commands:',
    ...enabledCommands.map((command) => `  ${command.name.padEnd(17)}${command.description}`),
  ];

  if (disabledCommands.length > 0) {
    lines.push(
      '',
      'Disabled commands (feature flags):',
      ...disabledCommands.map((command) => `  ${command.name.padEnd(17)}${command.description} [requires ${command.feature}]`),
      '',
      'To enable: set ZK_FEATURES=<feature>=on or edit features.config.json',
    );
  }

  lines.push('', 'Exit codes: 0 success, 1 error, 2 proof rejected by `verify`.', '');

  return lines.join('\n');
};

const reportError = (error: unknown, io: CliIo): number => {
  io.stderr(error instanceof CliError ? error.message : `Unexpected error: ${String(error)}`);
  return 1;
};

/** Imperative shell entry: maps argv to a command and returns a process exit code. */
export const runCli = async (argv: readonly string[], io: CliIo, context?: CliContext): Promise<number> => {
  const [name = 'help', ...rest] = argv;
  const command = commands.find((candidate) => candidate.name === name);
  if (!command) {
    io.stderr(`Unknown command: ${name}\n\n${helpText(context?.features)}`);
    return 1;
  }

  // Check if command is disabled by feature flag
  if (command.feature && context && !isEnabled(context.features, command.feature)) {
    io.stderr(
      `FEATURE_DISABLED: ${command.feature}\n\n` +
        `Command '${name}' requires the '${command.feature}' feature to be enabled.\n` +
        `To enable: set ZK_FEATURES=${command.feature}=on or edit features.config.json\n`,
    );
    return 1;
  }

  if (command === help) return help.run(parseArgs(rest), context ?? unusedContext, io);
  if (!context) return reportError(new CliError('CLI context is not configured'), io);
  try {
    return await command.run(parseArgs(rest), context, io);
  } catch (error) {
    return reportError(error, io);
  }
};

/** `help` never touches the context; this keeps its signature uniform without a real one. */
const unusedContext = undefined as unknown as CliContext;
