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
└── sd-jwt-structure.mmd
```

## Rendering

Render all diagrams to SVG artifacts:

```bash
pnpm docs:render
```

**Note:** The Mermaid CLI requires a headless browser (Chrome/Chromium) for rendering. On Windows, you may encounter Puppeteer/Chrome spawn errors. See [../visualization/README.md](../visualization/README.md) for troubleshooting and alternative rendering methods.

### Windows Workaround

On Windows, the rendering script is currently disabled due to Puppeteer compatibility issues. To render diagrams manually:

1. Use the [Mermaid Live Editor](https://mermaid.live/) to open each `.mmd` file
2. Export the diagram as SVG
3. Save the SVG file in the same directory with the `.svg` extension

Alternatively, run the rendering script on a Linux/macOS environment with Chrome installed.

## Adding New Diagrams

1. Create a new `.mmd` file in this directory following the naming convention: `kebab-case-name.mmd`
2. Use the dark theme configuration from the visualization guide
3. Add the corresponding SVG reference to the relevant markdown documentation
4. Run `pnpm docs:render` to generate the SVG artifact

The rendering script automatically discovers all `.mmd` files in this directory, so no script updates are required.

## Diagram Usage

Diagrams are referenced in markdown documentation using the standard image syntax:

```markdown
![Diagram Title](../diagrams/diagram-name.svg)
```

The `.mmd` source files are the source of truth. SVG files are generated artifacts and should not be edited manually.
