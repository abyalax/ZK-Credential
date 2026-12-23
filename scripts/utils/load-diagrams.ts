import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export type DiagramSource = {
  name: string;
  id: string;
  content: string;
};

// Lists the Mermaid (.mmd) file names in a directory, sorted.
export const listDiagramFiles = (diagramsDir: string): string[] =>
  readdirSync(diagramsDir)
    .filter((file) => file.endsWith('.mmd'))
    .sort((a, b) => a.localeCompare(b));

// Reads every Mermaid (.mmd) source in a directory, sorted by file name.
export const loadDiagrams = (diagramsDir: string): DiagramSource[] =>
  listDiagramFiles(diagramsDir).map((file) => {
    const id = file.replace('.mmd', '');
    return {
      name: id.replaceAll('-', ' '),
      id,
      content: readFileSync(join(diagramsDir, file), 'utf-8'),
    };
  });
