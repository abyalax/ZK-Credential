# Diagrams

This directory contains standalone Mermaid source files (`.mmd`) for all project diagrams, following the visualization guide at [../guide/visualization-tool.md](../guide/visualization-tool.md).

## Directory Structure

```
docs/diagrams/
├── README.md
├── credential-challenge-flow.mmd
├── proof-generation-pipeline.mmd
├── replay-protection-check.mmd
├── module-architecture.mmd
├── circuit-constraints-full.mmd
├── hybrid-enforcement-map.mmd
├── challenge-lifecycle.mmd
├── challenge-validation-flow.mmd
├── verification-flow.mmd
├── consumption-timing-security.mmd
├── combined-security-model.mmd
├── signature-binding-flow.mmd
├── key-binding-jwt-structure.mmd
├── selective-disclosure-protection.mmd
├── holder-key-binding-flow.mmd
├── sd-jwt-holder-binding-flow.mmd
└── sd-jwt-structure.mmd
```

## Rendering

### Interactive Visualization (Recommended)

For viewing diagrams interactively in your browser with source code access:

```bash
pnpm docs:visualize
```

This generates an HTML file at [`docs/visualization/index.html`](../visualization/index.html) that:
- Renders all diagrams dynamically using mermaid.js
- Provides a table of contents for navigation
- Allows you to view and copy the Mermaid source code for each diagram
- No browser installation required

### SVG Artifacts

For generating static SVG artifacts (e.g., for use in other documentation):

```bash
pnpm docs:render
```

**Note:** The rendering script uses Playwright with a headless Chromium browser to render Mermaid diagrams to SVG. The browser is automatically downloaded and installed via `npx playwright install chromium` during initial setup.

#### Setup Requirements for SVG Rendering

1. Install Playwright and download the Chromium browser:
   ```bash
   pnpm add -D @playwright/test
   npx playwright install chromium
   ```

2. Run the rendering command:
   ```bash
   pnpm docs:render
   ```

The script will automatically discover all `.mmd` files in the `docs/diagrams/` directory and generate corresponding `.svg` files.

## Adding New Diagrams

1. Create a new `.mmd` file in this directory following the naming convention: `kebab-case-name.mmd`
2. Use the dark theme configuration from the visualization guide
3. Add the corresponding SVG reference to the relevant markdown documentation
4. Run `pnpm docs:visualize` to update the interactive visualization page
5. Run `pnpm docs:render` to generate the SVG artifact (if needed for other documentation)

The rendering scripts automatically discover all `.mmd` files in this directory, so no script updates are required.

## Diagram Usage

Diagrams are referenced in markdown documentation using the standard image syntax:

```markdown
![Diagram Title](../diagrams/diagram-name.svg)
```

The `.mmd` source files are the source of truth. SVG files are generated artifacts and should not be edited manually.
