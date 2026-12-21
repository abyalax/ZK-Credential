import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const diagramsDir = 'docs/diagrams';
const outputFile = 'docs/visualization/index.md';

const args = process.argv.slice(2);
const syncFlag = args.includes('--sync');

const mmdFiles = readdirSync(diagramsDir)
  .filter((file) => file.endsWith('.mmd'))
  .sort((a, b) => a.localeCompare(b));

const diagrams = mmdFiles.map((file) => {
  const content = readFileSync(join(diagramsDir, file), 'utf-8');
  const name = file.replace('.mmd', '').replaceAll('-', ' ');
  return {
    name,
    id: file.replace('.mmd', ''),
    content,
  };
});

const markdown = `# ZK-Credential Visualizations

All diagrams rendered from Mermaid source files in \`docs/diagrams/\`.

---

${diagrams
  .map(
    (d) => `
## ${d.name}

\`\`\`mermaid
${d.content}
\`\`\`

`,
  )
  .join('---\n')}
`;

// Check if file exists and sync flag is not set
if (existsSync(outputFile) && !syncFlag) {
  console.log(`File ${outputFile} already exists. Use --sync flag to overwrite.`);
  process.exit(0);
}

writeFileSync(outputFile, markdown);
console.log(`Generated ${outputFile} with ${diagrams.length} diagrams`);
