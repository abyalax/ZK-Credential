import { execSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

const diagramsDir = 'docs/diagrams';

const mmdFiles = readdirSync(diagramsDir)
  .filter((file) => file.endsWith('.mmd'))
  .sort((a, b) => a.localeCompare(b));

console.log(`Found ${mmdFiles.length} diagram(s) in ${diagramsDir}`);

for (const file of mmdFiles) {
  const inputPath = join(diagramsDir, file);
  const outputPath = join(diagramsDir, file.replace('.mmd', '.svg'));

  console.log(`Rendering ${file} to SVG...`);

  try {
    execSync(`mmdc -i ${inputPath} -o ${outputPath}`, { stdio: 'inherit' });
    console.log(`✓ Generated ${outputPath}`);
  } catch (error) {
    console.error(`✗ Failed to render ${file}:`, error);
    process.exit(1);
  }
}

console.log('\nAll diagrams rendered successfully!');
