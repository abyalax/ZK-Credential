# Visualizations

Diagrams for ZK-Credential, following the tool choice in
[docs/guide/visualization-tool.md](../guide/visualization-tool.md). Mermaid is the exclusive
diagramming tool for this project; diagram source is kept in standalone `.mmd` files in the
`../diagrams/` directory.

## Rendering Diagrams

All diagrams are rendered from their `.mmd` source files to SVG artifacts using the Mermaid CLI. The project provides a convenience script to render all diagrams at once:

```bash
pnpm docs:render
```

This command automatically discovers and renders all `.mmd` files in `docs/diagrams/`.

**Note:** The Mermaid CLI requires a headless browser (Chrome/Chromium) for rendering. On Windows, ensure you have the required system dependencies installed. If you encounter Puppeteer/Chrome spawn errors, you may need to:

1. Install Microsoft Visual C++ Redistributable
2. Use WSL2 on Windows
3. Render diagrams on a Linux/macOS environment

### Manual Rendering

To render a single diagram manually:

```bash
npx mmdc -i docs/diagrams/diagram-name.mmd -o docs/diagrams/diagram-name.svg
```

Replace `diagram-name` with the actual file name (without the `.mmd` extension).

### Alternative: Online Rendering

If the CLI has issues in your environment, you can render diagrams using the [Mermaid Live Editor](https://mermaid.live/):

1. Open the `.mmd` file in a text editor
2. Copy the Mermaid source code
3. Paste it into the Mermaid Live Editor
4. Download the SVG artifact
5. Save it as `docs/diagrams/diagram-name.svg`

### When to Re-render

Re-render diagrams when:
- You modify a `.mmd` source file
- You add a new diagram
- You update the Mermaid theme configuration

The `.mmd` files are the source of truth; SVG files are generated artifacts and should not be edited manually.

## Issuer → Holder → Verifier credential + challenge flow

![Issuer → Holder → Verifier credential + challenge flow](../diagrams/credential-challenge-flow.svg)

## Proof generation pipeline

![Proof generation pipeline](../diagrams/proof-generation-pipeline.svg)

## Replay-protection check

![Replay-protection check](../diagrams/replay-protection-check.svg)

## Full module architecture

Functional Core / Imperative Shell + lightweight DDD boundaries, from
[docs/architecture/overview.md](../architecture/overview.md). Imports point inward only
(`interfaces -> infrastructure -> application -> domain -> shared`); `circuits/` and `contracts/`
sit outside the TypeScript app and are only reached through `infrastructure/`.

![Full module architecture](../diagrams/module-architecture.svg)

## Circuit constraint graph (`full` variant)

EdDSA-Poseidon issuer-signature check, holder-key binding, and the replay-protection public
signals, from [docs/protocol/protocol.md](../protocol/protocol.md) and
`circuits/src/templates/full.circom`.

![Circuit constraint graph (full variant)](../diagrams/circuit-constraints-full.svg)

## Hybrid enforcement map

On-chain issuer registry vs. off-chain challenge store, from
[docs/architecture/replay-protection.md](../architecture/replay-protection.md) and
`contracts/src/CredentialVerifier.sol`.

![Hybrid enforcement map](../diagrams/hybrid-enforcement-map.svg)
