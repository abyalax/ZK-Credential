import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

// Recursively lists every .ts file under a directory.
export const listTsFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    return statSync(path).isDirectory() ? listTsFiles(path) : path.endsWith('.ts') ? [path] : [];
  });

// Returns every module specifier used in `from '...'` clauses of a file.
export const importsOf = (file: string): string[] =>
  [...readFileSync(file, 'utf8').matchAll(/from\s+'([^']+)'/g)].map((match) => match[1] ?? '');

// Returns "file -> specifier" for each import under `dir` that `isViolation` flags.
export const findImportViolations = (dir: string, isViolation: (spec: string) => boolean): string[] =>
  listTsFiles(dir).flatMap((file) =>
    importsOf(file)
      .filter(isViolation)
      .map((spec) => `${file} -> ${spec}`),
  );
