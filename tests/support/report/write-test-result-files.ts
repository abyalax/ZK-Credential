import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export const writeTestResultFiles = async (
  resultsDir: string,
  fileName: string,
  jsonContent: string,
  csvContent: string,
): Promise<void> => {
  await Promise.all([
    writeFile(join(resultsDir, `${fileName}.json`), jsonContent),
    writeFile(join(resultsDir, `${fileName}.csv`), csvContent),
  ]);
};
