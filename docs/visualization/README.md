# Visualizations

Interactive visualization page for ZK-Credential diagrams. All diagrams are rendered dynamically from Mermaid source files using mermaid.js in the browser.

## Viewing Diagrams

### HTML Visualization

Open the interactive visualization page:

```bash
pnpm docs:visualize
```

Then open [`index.html`](index.html) in your browser.

This generates an HTML file that:
- Loads all Mermaid source files from [`../diagrams/`](../diagrams/)
- Renders them dynamically using mermaid.js
- Provides a table of contents for navigation
- Allows you to view the source code for each diagram

### Markdown Visualization

Generate a single markdown file with all diagrams:

```bash
pnpm docs:visualize:md
```

This generates [`index.md`](index.md) with:
- All Mermaid diagrams as code blocks
- Table of contents with links to each diagram
- Pure markdown format (no JavaScript required)

To overwrite existing file:

```bash
pnpm docs:visualize:md:sync
```

You can also use the CLI command:

```bash
pnpm cli docs md
pnpm cli docs md:sync
```

## Rendering SVG Artifacts

For generating static SVG artifacts (e.g., for use in other documentation):

```bash
pnpm docs:render
```

This uses Playwright with a headless Chromium browser to render all `.mmd` files to SVG artifacts.

### Setup Requirements

The SVG rendering script requires Playwright and Chromium:

```bash
pnpm add -D @playwright/test
npx playwright install chromium
```

See [`../diagrams/README.md`](../diagrams/README.md) for detailed setup instructions.

## Diagrams

The visualization page includes all 16 diagrams:

1. **Credential Challenge Flow** - End-to-end flow from issuer through holder to verifier
2. **Proof Generation Pipeline** - Pipeline for generating zero-knowledge proofs
3. **Replay Protection Check** - Challenge validation logic
4. **Module Architecture** - Functional Core / Imperative Shell + DDD boundaries
5. **Circuit Constraints (Full Variant)** - EdDSA-Poseidon issuer-signature and holder-key binding
6. **Hybrid Enforcement Map** - On-chain issuer registry vs. off-chain challenge store
7. **Challenge Lifecycle** - State diagram: Issued → Consumed → Expired
8. **Challenge Validation Flow** - Decision tree for challenge validation
9. **Combined Security Model** - Multi-layered security combining replay protection and signature binding
10. **Consumption Timing Security** - Invalid proof attempts don't consume the challenge
11. **Holder Key Binding Flow** - Key pair generation and signature-based verification
12. **Key-Binding JWT Structure** - Structure of the key-binding JWT
13. **SD-JWT Structure** - Selective Disclosure JWT structure
14. **Selective Disclosure Protection** - Protection against disclosure tampering
15. **Signature Binding Flow** - Challenge issuance and verification binding
16. **Verification Flow** - Complete verification flow

Each diagram has a "Show Source" button to view the underlying Mermaid code.