import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { commandNames } from '@zk-credential/cli/src/index.js';
import { createApp } from '@zk-credential/server/src/http/index.js';
import { commandOf, EXEMPT_ROUTES, OPERATIONS } from '@zk-credential/server/src/operations.js';
import { renderOperationsDoc } from '@zk-credential/server/src/operations-doc.js';
import { describe, expect, it } from 'vitest';
import { listRoutes } from '../../support/routes.js';
import { createSimulationServices } from '../../support/simulation-services.js';

const ROOT = join(import.meta.dirname, '../../..');
// Git on Windows may check files out with CRLF, while generated text uses LF.
const read = (path: string): string => readFileSync(join(ROOT, path), 'utf8').replaceAll('\r\n', '\n');

const { services, features } = createSimulationServices();
const quietLogger = { error: () => undefined };

describe('operation manifest (docs/architecture/cli-first.md, section 8)', () => {
  it('T1: every HTTP route has a CLI operation or is exempt', async () => {
    const { app } = await createApp({ services, features, logger: quietLogger });
    const covered = new Set([...OPERATIONS.flatMap((operation) => operation.http ?? []), ...EXEMPT_ROUTES]);
    const orphans = listRoutes(app).filter((route) => !covered.has(route));
    expect(orphans.map((route) => `HTTP route ${route} has no CLI operation`)).toEqual([]);
  });

  it('T1 (reverse): every manifest route exists on the server', async () => {
    const { app } = await createApp({ services, features, logger: quietLogger });
    const registered = new Set(listRoutes(app));
    const missing = OPERATIONS.flatMap((operation) => operation.http ?? []).filter((route) => !registered.has(route));
    expect(missing).toEqual([]);
  });

  it('T2: every CLI name in the manifest is a registered command', () => {
    const unknown = OPERATIONS.map(commandOf).filter((name) => !commandNames.includes(name));
    expect(unknown).toEqual([]);
  });

  it('T3: every use case is a key of the container slice', () => {
    const missing = OPERATIONS.map(({ useCase }) => useCase).filter((useCase) => !(useCase in services));
    expect(missing).toEqual([]);
  });

  it('keeps operation ids unique', () => {
    const ids = OPERATIONS.map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('T5: docs/cli/command.md documents every command', () => {
    const doc = read('docs/cli/command.md');
    const undocumented = commandNames.filter((name) => !doc.includes(`\`${name}\``));
    expect(undocumented).toEqual([]);
  });

  it('T6: docs/ui/operations.md matches the manifest (run `pnpm docs:operations`)', () => {
    expect(read('docs/ui/operations.md')).toBe(renderOperationsDoc());
  });
});
