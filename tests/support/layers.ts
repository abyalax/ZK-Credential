import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

/** Repository root, resolved from this support folder (tests/support -> root). */
export const REPO_ROOT = resolve(import.meta.dirname, '../..');

/** Architecture layers, mapped to the repo folders that implement them. */
export type Layer = 'shared' | 'domain' | 'application' | 'infrastructure' | 'interfaces' | 'external';

const LAYER_PREFIXES: ReadonlyArray<readonly [string, Layer]> = [
  ['packages/shared/', 'shared'],
  ['packages/core/src/domain/', 'domain'],
  ['packages/core/src/application/', 'application'],
  ['packages/core/src/index', 'application'],
  ['packages/cryptography/', 'infrastructure'],
  ['packages/proof-system/', 'infrastructure'],
  ['packages/database/', 'infrastructure'],
  ['packages/dashboard/', 'infrastructure'],
  ['packages/i18n/', 'infrastructure'],
  ['apps/cli/', 'interfaces'],
  ['apps/server/', 'interfaces'],
];

/** Workspace package name -> repo folder. */
const PACKAGE_DIRS: Record<string, string> = {
  '@zk-credential/shared': 'packages/shared',
  '@zk-credential/core': 'packages/core',
  '@zk-credential/cryptography': 'packages/cryptography',
  '@zk-credential/proof-system': 'packages/proof-system',
  '@zk-credential/database': 'packages/database',
  '@zk-credential/dashboard': 'packages/dashboard',
  '@zk-credential/i18n': 'packages/i18n',
  '@zk-credential/cli': 'apps/cli',
  '@zk-credential/server': 'apps/server',
};

export const layerOfRelativePath = (repoRelative: string): Layer => {
  for (const [prefix, layer] of LAYER_PREFIXES) {
    if (repoRelative.startsWith(prefix)) return layer;
  }
  return 'external';
};

/** Resolves an import specifier in `file` to a repo-relative path, or 'external' for third-party modules. */
export const resolveSpec = (file: string, spec: string): string => {
  if (spec.startsWith('.')) {
    return relative(REPO_ROOT, resolve(dirname(file), spec)).replace(/\\/g, '/');
  }
  for (const [name, dir] of Object.entries(PACKAGE_DIRS)) {
    if (spec === name || spec.startsWith(`${name}/`)) {
      return dir + spec.slice(name.length);
    }
  }
  return spec; // third-party specifier, returned unchanged
};

export const layerOfSpec = (file: string, spec: string): Layer => {
  const target = resolveSpec(file, spec);
  return target.startsWith('packages/') || target.startsWith('apps/') || target.startsWith('.')
    ? layerOfRelativePath(target)
    : 'external';
};

/** Lists every .ts file under a directory. Throws if the directory does not exist, so a moved path cannot pass silently. */
export const listTsFiles = (dir: string, accept: (path: string) => boolean = (path) => path.endsWith('.ts')): string[] => {
  if (!existsSync(dir)) throw new Error(`architecture scan: directory missing: ${dir}`);
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    return statSync(path).isDirectory() ? listTsFiles(path, accept) : accept(path) ? [path] : [];
  });
};

/** Every import/export specifier in a file. */
export const specsOf = (file: string): string[] =>
  [...readFileSync(file, 'utf8').matchAll(/(?:from|import\(|import)\s*['"]([^'"]+)['"]/g)].map((m) => m[1] ?? '');

/** Lists `file -> spec` for every import in `files` that `isViolation` flags. */
export const importViolations = (files: readonly string[], isViolation: (file: string, spec: string) => boolean): string[] =>
  files.flatMap((file) =>
    specsOf(file)
      .filter((spec) => isViolation(file, spec))
      .map((spec) => `${file} -> ${spec}`),
  );
