import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const diagramsDir = 'docs/diagrams';

const mmdFiles = readdirSync(diagramsDir)
  .filter((file) => file.endsWith('.mmd'))
  .sort((a, b) => a.localeCompare(b));

console.log(`Found ${mmdFiles.length} diagram(s) in ${diagramsDir}`);

async function renderDiagrams() {
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const page = await context.newPage();

  try {
    const renderDiagram = async (file: string): Promise<void> => {
      const inputPath = join(diagramsDir, file);
      const outputPath = join(diagramsDir, file.replace('.mmd', '.svg'));

      console.log(`Rendering ${file} to SVG...`);

      try {
        const definition = readFileSync(inputPath, 'utf-8');

        const html = `
          <!DOCTYPE html>
          <html>
          <head>
            <script src="https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js"></script>
          </head>
          <body>
            <div class="mermaid">
${definition}
            </div>
            <script>
              mermaid.initialize({ startOnLoad: true });
            </script>
          </body>
          </html>
        `;

        await page.setContent(html, { waitUntil: 'networkidle' });
        const svg = await page.$eval('svg', (el) => el.outerHTML);
        writeFileSync(outputPath, svg);

        console.log(`✓ Generated ${outputPath}`);
      } catch (error) {
        console.error(`✗ Failed to render ${file}:`, error);
        process.exit(1);
      }
    };

    const renderAllDiagrams = async (files: readonly string[]): Promise<void> => {
      if (files.length === 0) return;
      const [file, ...rest] = files;
      if (file) await renderDiagram(file);
      await renderAllDiagrams(rest);
    };

    await renderAllDiagrams(mmdFiles);

    console.log('\nAll diagrams rendered successfully!');
  } finally {
    await browser.close();
  }
}

await renderDiagrams();
