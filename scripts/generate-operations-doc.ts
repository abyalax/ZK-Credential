import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { REPOSITORY_ROOT } from '../src/infrastructure/index.js';
import { renderOperationsDoc } from '../src/interfaces/operations-doc.js';

// Writes docs/ui/operations.md from the manifest; the unit test checks that the committed copy matches.
await writeFile(join(REPOSITORY_ROOT, 'docs', 'ui', 'operations.md'), renderOperationsDoc(), 'utf8');
