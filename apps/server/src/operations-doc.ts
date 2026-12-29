import { OPERATIONS, type Operation } from '@zk-credential/server/src/operations.js';

const cell = (values: readonly string[] | string | undefined): string => {
  if (values === undefined) return 'none';
  const list = typeof values === 'string' ? [values] : values;
  return list.map((value) => `\`${value}\``).join('<br>');
};

const formatMarkdownTable = (rows: readonly (readonly string[])[]): string => {
  const header = rows[0];
  if (!header) return '';

  const widths = header.map((_, column) => Math.max(...rows.map((row) => row[column]?.length ?? 0)));

  return rows
    .map((row, index) => {
      if (index === 1) {
        return `| ${widths.map((width) => '-'.repeat(width)).join(' | ')} |`;
      }

      return `| ${widths.map((width, column) => (row[column] ?? '').padEnd(width)).join(' | ')} |`;
    })
    .join('\n');
};

/** Markdown of `docs/ui/operations.md`, generated from the manifest so the table cannot drift (test T6). */
export const renderOperationsDoc = (operations: readonly Operation[] = OPERATIONS): string =>
  [
    '# Operations',
    '',
    'Generated from `apps/server/src/operations.ts` by `pnpm docs:operations`. Do not edit by hand:',
    'the test `tests/unit/interfaces/operations.test.ts` fails when this file differs from the manifest.',
    '',
    'Rule: every HTTP route has a CLI command (`docs/architecture/cli-first.md`).',
    '',
    formatMarkdownTable([
      ['Operation', 'Use case', 'CLI', 'HTTP', 'Feature'],
      ['---', '---', '---', '---', '---'],
      ...operations.map(({ id, useCase, cli, http, feature }) => [
        `\`${id}\``,
        `\`${useCase}\``,
        cell(`pnpm cli ${cli}`),
        cell(http),
        feature ? cell(feature) : 'core',
      ]),
    ]),
    '',
  ].join('\n');
