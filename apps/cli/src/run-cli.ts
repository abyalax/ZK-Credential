import type { FeatureName, FeatureSet } from '@zk-credential/core/src/domain/feature/index.js';
import { defaultFeatureSet, isEnabled } from '@zk-credential/core/src/domain/feature/index.js';
import { CliError, parseArgs } from './args.js';
import { type Command, protocolCommands } from './command/commands/index.js';
import type { CliContext, CliIo } from './context.js';

export type { CliContext, CliIo } from './context.js';

const help: Command = {
  name: 'help',
  description: 'Show available commands',
  run: async (_args, context, io) => {
    io.stdout(helpText(context?.features ?? defaultFeatureSet()));
    return 0;
  },
};

const commands: readonly Command[] = [help, ...protocolCommands];

/** Every registered command name, in help order (used by the operation manifest and the docs tests). */
export const commandNames: readonly string[] = commands.map((command) => command.name);

/** A command without a `feature` is core and always available. */
const isAvailable = (command: Command, features: FeatureSet): boolean => !command.feature || isEnabled(features, command.feature);

const enableHint = (feature: FeatureName): string => `set ZK_FEATURES=${feature}=on or edit features.config.json`;

const commandLine = (command: Command, suffix = ''): string => `  ${command.name.padEnd(17)}${command.description}${suffix}`;

/** The command table for one feature set: enabled commands first, disabled ones in their own section. */
const helpText = (features: FeatureSet): string => {
  const disabled = commands.filter((command) => !isAvailable(command, features));
  const lines = [
    'zk-credential CLI',
    '',
    'Usage: pnpm cli <command> [--flag value]',
    '',
    'Commands:',
    ...commands.filter((command) => isAvailable(command, features)).map((command) => commandLine(command)),
  ];
  if (disabled.length > 0) {
    lines.push(
      '',
      'Disabled commands (feature flags):',
      ...disabled.map((command) => commandLine(command, ` [requires ${command.feature}]`)),
      '',
      'To enable a feature: set ZK_FEATURES=<feature>=on or edit features.config.json',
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
  const features = context?.features ?? defaultFeatureSet();
  const command = commands.find((candidate) => candidate.name === name);
  // An unknown name stays "Unknown command"; it is never reported as a disabled feature.
  if (!command) {
    io.stderr(`Unknown command: ${name}\n\n${helpText(features)}`);
    return 1;
  }
  if (command.feature && !isAvailable(command, features)) {
    io.stderr(`FEATURE_DISABLED: ${command.feature}\nhint: ${enableHint(command.feature)}`);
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

/** `help` only reads the feature set when a context exists; this keeps its signature uniform without one. */
const unusedContext = undefined as unknown as CliContext;
