import type { FeatureName } from '@zk-credential/core/src/domain/feature/index.js';
import type { ParsedArgs } from '../../args.js';
import type { CliContext, CliIo } from '../../context.js';

export interface Command {
  readonly name: string;
  readonly description: string;
  /** Optional feature flag; if set, command is only available when the feature is enabled. */
  readonly feature?: FeatureName;
  /** Returns the process exit code. Throw `CliError` for usage mistakes. */
  readonly run: (args: ParsedArgs, context: CliContext, io: CliIo) => Promise<number>;
}
