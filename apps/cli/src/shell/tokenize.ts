/** Splits a line like a shell does for simple cases: whitespace, "double" and 'single' quotes. */
export const tokenize = (line: string): string[] =>
  [...line.matchAll(/(?:[^\s"']+|"[^"]*"?|'[^']*'?)+/g)].map(([token]) =>
    token.replace(
      /"([^"]*)"?|'([^']*)'?/g,
      (_match, double: string | undefined, single: string | undefined) => double ?? single ?? '',
    ),
  );

/** The equivalent command line for display, with password values hidden. */
export const formatArgv = (argv: readonly string[]): string =>
  argv
    .map((arg, index) => {
      if (arg.startsWith('--password=')) return '--password=***';
      if (argv[index - 1] === '--password') return '***';
      return /\s/.test(arg) ? JSON.stringify(arg) : arg;
    })
    .join(' ');
