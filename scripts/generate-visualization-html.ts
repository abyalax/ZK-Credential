import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const diagramsDir = 'docs/diagrams';
const outputFile = 'docs/visualization/index.html';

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

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>ZK-Credential Visualizations</title>
  <script src="https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js"></script>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
      background: #09090b;
      color: #e4e4e7;
      margin: 0;
      padding: 20px;
      line-height: 1.6;
    }
    h1 {
      border-bottom: 1px solid #3f3f46;
      padding-bottom: 0.5em;
    }
    h2 {
      margin-top: 2em;
      color: #a1a1aa;
    }
    .diagram-container {
      background: #18181b;
      border: 1px solid #3f3f46;
      border-radius: 8px;
      padding: 20px;
      margin: 20px 0;
    }
    .diagram-content {
      display: flex;
      justify-content: center;
      overflow-x: auto;
    }
    .source-toggle {
      margin-top: 10px;
    }
    .source-toggle button {
      background: #27272a;
      color: #e4e4e7;
      border: 1px solid #52525b;
      padding: 8px 16px;
      border-radius: 4px;
      cursor: pointer;
    }
    .source-toggle button:hover {
      background: #3f3f46;
    }
    .source-code {
      display: none;
      background: #09090b;
      border: 1px solid #3f3f46;
      border-radius: 4px;
      padding: 15px;
      margin-top: 10px;
      overflow-x: auto;
    }
    .source-code pre {
      margin: 0;
      font-family: 'Courier New', monospace;
      font-size: 14px;
      color: #a1a1aa;
    }
    .source-code.visible {
      display: block;
    }
    .toc {
      background: #18181b;
      border: 1px solid #3f3f46;
      border-radius: 8px;
      padding: 20px;
      margin-bottom: 30px;
    }
    .toc ul {
      list-style: none;
      padding: 0;
      margin: 0;
    }
    .toc li {
      margin: 8px 0;
    }
    .toc a {
      color: #a1a1aa;
      text-decoration: none;
    }
    .toc a:hover {
      color: #e4e4e7;
      text-decoration: underline;
    }
  </style>
</head>
<body>
  <h1>ZK-Credential Visualizations</h1>
  <p>
    All diagrams rendered dynamically from Mermaid source files in <code>docs/diagrams/</code>.
    Click "Show Source" to view the Mermaid code for each diagram.
  </p>

  <div class="toc">
    <h2>Table of Contents</h2>
    <ul>
${diagrams.map((d) => `      <li><a href="#${d.id}">${d.name}</a></li>`).join('\n')}
    </ul>
  </div>

${diagrams
  .map(
    (d) => `
  <div class="diagram-container" id="${d.id}">
    <h2>${d.name}</h2>
    <div class="diagram-content">
      <div class="mermaid">
${d.content}
      </div>
    </div>
    <div class="source-toggle">
      <button onclick="toggleSource('${d.id}')">Show Source</button>
    </div>
    <div class="source-code" id="${d.id}-source">
      <pre>${d.content.replaceAll('<', '&lt;').replaceAll('>', '&gt;')}</pre>
    </div>
  </div>
`,
  )
  .join('\n')}

  <script>
    mermaid.initialize({
      startOnLoad: true,
      theme: 'dark',
      themeVariables: {
        background: '#09090b',
        primaryColor: '#27272a',
        primaryTextColor: '#e4e4e7',
        primaryBorderColor: '#52525b',
        lineColor: '#71717a',
        secondaryColor: '#1e1e22',
        tertiaryColor: '#18181b',
      }
    });

    function toggleSource(id) {
      const source = document.getElementById(id + '-source');
      const button = source.previousElementSibling.querySelector('button');
      if (source.classList.contains('visible')) {
        source.classList.remove('visible');
        button.textContent = 'Show Source';
      } else {
        source.classList.add('visible');
        button.textContent = 'Hide Source';
      }
    }
  </script>
</body>
</html>
`;

writeFileSync(outputFile, html);
console.log(`Generated ${outputFile} with ${diagrams.length} diagrams`);
