import { existsSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { CliError } from '../../args.js';
import type { Command } from './types.js';

export const resetState: Command = {
  name: 'reset-state',
  description: 'Reset the state by removing the .zk-state directory',
  run: async (_args, _context, io) => {
    const statePath = resolve('.zk-state');
    if (!existsSync(statePath)) {
      io.stdout('State directory .zk-state does not exist. Nothing to reset.\n');
      return 0;
    }
    try {
      rmSync(statePath, { recursive: true, force: true });
      io.stdout('State directory .zk-state removed successfully.\n');
      return 0;
    } catch (error) {
      throw new CliError(`Failed to remove .zk-state: ${error instanceof Error ? error.message : String(error)}`);
    }
  },
};
