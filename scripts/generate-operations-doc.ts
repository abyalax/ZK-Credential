import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { REPOSITORY_ROOT } from '@zk-credential/server/src/infrastructure.js';
import { renderOperationsDoc } from '@zk-credential/server/src/operations-doc.js';

// Writes docs/ui/operations.md from the manifest; the unit test checks that the committed copy matches.
await writeFile(join(REPOSITORY_ROOT, 'docs', 'ui', 'operations.md'), renderOperationsDoc(), 'utf8');
