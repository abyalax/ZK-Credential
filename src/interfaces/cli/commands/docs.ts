import { execSync } from 'node:child_process';
import type { Command } from './types.js';

export const docs: Command = {
  name: 'docs',
  description: 'Generate documentation: [md|html|render|md:sync]',
  run: (args, _context, io) => {
    const [subcommand] = args.positional;

    if (!subcommand) {
      io.stderr('Usage: zk-credential docs [md|html|render|md:sync]');
      io.stderr('  md      - Generate markdown visualization (no overwrite)');
      io.stderr('  md:sync - Generate markdown visualization (sync/overwrite)');
      io.stderr('  html    - Generate HTML visualization');
      io.stderr('  render  - Render mermaid diagrams to images');
      return Promise.resolve(1);
    }

    const commands: Record<string, string> = {
      md: 'pnpm docs:visualize:md',
      'md:sync': 'pnpm docs:visualize:md:sync',
      html: 'pnpm docs:visualize',
      render: 'pnpm docs:render',
    };

    const command = commands[subcommand];
    if (!command) {
      io.stderr(`Unknown subcommand: ${subcommand}`);
      io.stderr(`Available: ${Object.keys(commands).join(', ')}`);
      return Promise.resolve(1);
    }

    try {
      execSync(command, { stdio: 'inherit' });
      return Promise.resolve(0);
    } catch (error) {
      io.stderr(`Failed to run: ${command}`);
      return Promise.resolve(1);
    }
  },
};
