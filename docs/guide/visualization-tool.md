# Mermaid Visualization Guide — ZK-Credential

Project-wide diagramming standard for issuer/holder binding, replay protection, and zk-SNARK credential verification.

## 1. Standard

**Mermaid is the only permitted diagramming tool in this project.**

All diagrams must be authored as standalone `.mmd` files containing Mermaid source only. Markdown documents must reference the rendered diagram artifact (normally SVG); do not embed Mermaid source blocks in `.md` files.

This applies to:

- Sequence diagrams
- Flowcharts
- State diagrams
- System and module architecture diagrams
- Circuit constraint graphs
- Credential lifecycle diagrams
- On-chain and off-chain responsibility maps

Do not introduce D2, PlantUML, Graphviz, or separate diagram source formats.

Complexity is not a reason to change tools. Split large diagrams into smaller, focused Mermaid diagrams instead.

## 2. Core principles

| Principle       | Rule                                                                                |
| --------------- | ----------------------------------------------------------------------------------- |
| Readability     | A reader should understand the diagram without inspecting every label.              |
| Accuracy        | Show actual data dependencies, execution order, and component responsibilities.     |
| Hierarchy       | Group related operations into meaningful phases or responsibilities.                |
| Concision       | Keep node labels short; move detailed explanations into notes or surrounding prose. |
| Consistency     | Reuse terminology from the protocol and implementation.                             |
| Maintainability | Keep Mermaid source in a standalone `.mmd` file dedicated to that diagram.          |
| Theme           | Use a neutral grayscale palette that works in dark and light contexts.              |

Prefer several focused diagrams over one oversized diagram. Each diagram should answer one clear question.

## 3. Selecting a Mermaid diagram type

| Diagram purpose                                         | Mermaid type      |
| ------------------------------------------------------- | ----------------- |
| Component-to-component interaction over time            | `sequenceDiagram` |
| Data flow, processing pipeline, or conditional workflow | `flowchart`       |
| Lifecycle and state transitions                         | `stateDiagram-v2` |
| Relational data model                                   | `erDiagram`       |
| Class and interface relationships                       | `classDiagram`    |

For architecture and circuit diagrams, use `flowchart` with `subgraph` to represent logical boundaries and responsibilities.

## 4. Circuit constraint graph rules

Circuit constraint graphs must explain how inputs participate in constraints and how constrained values relate to public outputs. They are not merely lists of Circom components.

### 4.1 Separate input visibility

Always distinguish:

- **Private inputs**: witness values that are not intended to be disclosed as public signals.
- **Public inputs**: externally supplied values exposed as public signals.
- **Public outputs**: values explicitly exposed by the circuit as outputs.

Use separate grouped containers for private and public inputs. Keep outputs visually distinct from both inputs and internal constraints.

Do not combine private inputs, public inputs, and outputs into one generic "Inputs" node.

### 4.2 Group constraints by responsibility

Group constraints into meaningful verification responsibilities. For the `full` credential circuit, the recommended high-level grouping is:

1. **Credential Validation** — credential commitment and GPA threshold/range constraints.
2. **Issuer Authentication** — issuer public-key hash derivation and EdDSA-Poseidon signature verification.
3. **Holder-Key Binding** — relationship between the holder private key and credential-bound holder public key.
4. **Replay Protection** — constraints binding the proof to the challenge and verifier identity.

Use one `subgraph` per responsibility. Give each group a short, numbered or otherwise clearly ordered title when ordering helps comprehension.

These groups are a presentation convention; they do not imply that the circuit executes them sequentially.

### 4.3 Show meaningful data dependencies

Draw an edge whenever a value is consumed by a constraint or passed to another operation.

Label important edges when the relationship is not self-evident. Examples:

- Credential commitment `C` passed as the signed message `M`.
- `holderPublicKey` extracted from credential attributes and checked against the derived key.
- `challenge` and `verifierId` supplied to replay-binding constraints.
- Issuer public-key coordinates used for both key-hash derivation and signature verification.

Do not draw connections merely to make the diagram look complete. Every edge must represent a real dependency supported by the circuit implementation.

### 4.4 Keep cryptographic operations distinct

Do not collapse related cryptographic operations into one generic "issuer verification" node.

For example, show these as distinct operations:

- Deriving `issuerKeyHash` from issuer public-key coordinates.
- Verifying the EdDSA-Poseidon signature over the credential commitment.

Likewise, show holder-key derivation/binding separately from issuer signature verification.

### 4.5 Avoid oversized input nodes

Do not place every credential field and every signature element into one long, dense node if it harms readability.

Instead:

- Use concise field lists with line breaks.
- Separate credential attributes from signature inputs when they feed different constraints.
- Keep implementation-specific field order in prose or a nearby table when the order matters.
- Preserve exact field names from the circuit.

Do not omit fields that are material to the constraint being documented.

### 4.6 Distinguish public output from internal values

Public outputs must have a visually distinct node and a clearly labeled relationship to the constraint that produces them.

Do not imply that a value is a public output merely because it is derived internally. Confirm output declarations in the circuit source before labeling it as an output.

### 4.7 Circuit diagram accuracy checklist

Before publishing a circuit graph, verify it against the actual `.circom` implementation:

- [ ] Private inputs, public inputs, and public outputs are classified correctly.
- [ ] Each constraint is assigned to the correct logical responsibility.
- [ ] Every edge represents a real data dependency.
- [ ] Important edges are labeled with the relevant value or relationship.
- [ ] Commitment construction and signature verification are distinct.
- [ ] Issuer-key hash derivation is not confused with signature verification.
- [ ] Holder-key binding is shown independently.
- [ ] Replay-protection inputs and constraints are represented accurately.
- [ ] Public outputs match the circuit's actual output declarations.
- [ ] Field names, hash arity, and constraint semantics match the source code.

If implementation details are not confirmed, do not infer them from a protocol description. Mark the detail as unspecified or omit it.

## 5. Recommended circuit graph layout

Use a top-to-bottom overall layout, with inputs first, grouped constraints in the middle, and public outputs last.

Within the input and constraint regions, use left-to-right grouping where it improves comparison and reduces edge crossings.

Recommended structure:

```text
Circuit Inputs
├── Private Inputs
│   ├── Credential Attributes
│   ├── Issuer Signature
│   └── Holder Private Key
└── Public Inputs
    ├── GPA Threshold
    ├── Challenge
    └── Verifier ID

Constraint Verification
├── 1. Credential Validation
├── 2. Issuer Authentication
├── 3. Holder-Key Binding
└── 4. Replay Protection

Public Outputs
└── Declared circuit outputs
```

This is a logical grouping, not an execution sequence. Edges must still show the actual dependencies between inputs, constraints, and outputs.

## 6. Sequence diagram readability

Sequence diagrams must communicate interactions between independently responsible actors or components.

### 6.1 Avoid uninterrupted workflows

Do not put a long workflow into one uninterrupted sequence when it contains distinct phases.

Use:

- `autonumber` to make interaction order easy to reference.
- `rect` to group meaningful phases.
- `Note` for internal processing or explanatory context.
- `alt` / `else` for mutually exclusive outcomes.
- `opt` for optional behavior.
- `loop` for repeated behavior.

### 6.2 Participants and messages

- Use `actor` for external people or roles.
- Use `participant` for software components and services.
- Give each independently responsible component its own participant.
- Keep message labels concise and implementation-oriented.
- Avoid combining multiple independent components into one participant merely to reduce diagram width.

Good:

```mermaid
sequenceDiagram
    Holder->>Verifier: submitProof(proof, publicSignals)
    Verifier->>Chain: verifyCredential(proof, publicSignals)
    Chain-->>Verifier: verificationResult
```

Avoid paragraphs inside message labels. Put additional explanation in notes or the surrounding documentation.

### 6.3 Internal operations

Use notes for local operations that do not represent communication with another component.

```mermaid
sequenceDiagram
    Note over Holder: Generate proof locally
```

Do not create artificial self-messages just to describe internal processing.

### 6.4 Conditional outcomes

Represent mutually exclusive paths with `alt` and `else`, rather than combining outcomes in a single message.

```mermaid
sequenceDiagram
    alt Proof is valid
        Verifier-->>Holder: Accepted
    else Proof is invalid
        Verifier-->>Holder: Rejected
    end
```

## 7. Flowchart readability

- Use `flowchart TD` for top-to-bottom processes.
- Use `flowchart LR` for short linear pipelines.
- Use `subgraph` to group related responsibilities or system boundaries.
- Use decision nodes only when a real conditional branch exists.
- Keep node labels concise.
- Label conditional edges with meaningful outcomes such as `Yes`, `No`, `Valid`, or `Invalid`.
- Avoid unnecessary crossing connections.
- Split unrelated processes into separate diagrams.

Do not use a flowchart to imply execution order between independent constraints when the graph is intended to show logical dependencies.

## 8. Theme and visual design

Use a neutral grayscale palette. Avoid unnecessary saturated colors, gradients, and decorative styling.

### 8.1 Neutral palette

| Role             | Color     |
| ---------------- | --------- |
| Dark background  | `#09090b` |
| Dark surface     | `#18181b` |
| Medium surface   | `#27272a` |
| Border           | `#52525b` |
| Secondary line   | `#71717a` |
| Muted text       | `#a1a1aa` |
| Light text       | `#e4e4e7` |
| Light background | `#ffffff` |
| Light surface    | `#f4f4f5` |
| Dark text        | `#18181b` |

Use restrained contrast to distinguish containers, nodes, and outputs. Do not assign a different bright color to every group.

### 8.2 Dark theme

Use this initialization block for dark documentation environments:

```mermaid
%%{init: {
  "theme": "dark",
  "themeVariables": {
    "background": "#09090b",
    "primaryColor": "#27272a",
    "primaryTextColor": "#e4e4e7",
    "primaryBorderColor": "#52525b",
    "lineColor": "#71717a",
    "secondaryColor": "#1e1e22",
    "tertiaryColor": "#18181b",
    "actorBkg": "#27272a",
    "actorBorder": "#52525b",
    "actorTextColor": "#e4e4e7",
    "actorLineColor": "#52525b",
    "signalColor": "#a1a1aa",
    "signalTextColor": "#e4e4e7",
    "labelBoxBkgColor": "#27272a",
    "labelBoxBorderColor": "#52525b",
    "labelTextColor": "#e4e4e7",
    "noteBkgColor": "#18181b",
    "noteBorderColor": "#3f3f46",
    "noteTextColor": "#d4d4d8",
    "activationBkgColor": "#3f3f46",
    "activationBorderColor": "#71717a",
    "loopTextColor": "#e4e4e7"
  }
}}%%
```

### 8.3 Light theme

Use this initialization block for light documentation environments:

```mermaid
%%{init: {
  "theme": "base",
  "themeVariables": {
    "background": "#ffffff",
    "primaryColor": "#f4f4f5",
    "primaryTextColor": "#18181b",
    "primaryBorderColor": "#a1a1aa",
    "lineColor": "#71717a",
    "secondaryColor": "#e4e4e7",
    "tertiaryColor": "#fafafa",
    "actorBkg": "#f4f4f5",
    "actorBorder": "#a1a1aa",
    "actorTextColor": "#18181b",
    "actorLineColor": "#a1a1aa",
    "signalColor": "#52525b",
    "signalTextColor": "#18181b",
    "labelBoxBkgColor": "#f4f4f5",
    "labelBoxBorderColor": "#a1a1aa",
    "labelTextColor": "#18181b",
    "noteBkgColor": "#fafafa",
    "noteBorderColor": "#d4d4d8",
    "noteTextColor": "#27272a",
    "activationBkgColor": "#e4e4e7",
    "activationBorderColor": "#a1a1aa",
    "loopTextColor": "#18181b"
  }
}}%%
```

### 8.4 Theme selection

When documentation is rendered through an MDX environment that supports interactive components, prefer a dark/light theme toggle.

Expected behavior:

- Dark mode uses a dark background and light text.
- Light mode uses a white background and dark text.
- Both modes display identical diagram structure and content.
- Theme switching must not alter the underlying workflow or data.
- Reuse the same diagram definition where the rendering environment supports dynamic theme configuration.

If dynamic Mermaid configuration is unavailable, provide separate dark and light renderings only when both are needed. For ordinary Markdown documentation, use the theme appropriate to the target environment.

## 9. Project-specific diagram mapping

| Subject                                                  | Mermaid type             | Guidance                                                                                    |
| -------------------------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------- |
| Issuer → Holder → Verifier credential and challenge flow | `sequenceDiagram`        | Group registration, challenge, proof generation, verification, and consumption into phases. |
| Proof generation pipeline                                | `flowchart`              | Show witness, circuit, proof generation, and verification stages.                           |
| Replay-protection workflow                               | `flowchart`              | Show challenge lifecycle, consumption, and replay rejection.                                |
| Full module architecture                                 | `flowchart` + `subgraph` | Group modules by architectural responsibility or boundary.                                  |
| Circuit constraint graph                                 | `flowchart` + `subgraph` | Separate input visibility and group constraints by responsibility.                          |
| On-chain vs. off-chain responsibilities                  | `flowchart` + `subgraph` | Make the two execution domains explicit.                                                    |
| Authentication and authorization flow                    | `sequenceDiagram`        | Show client, API, middleware, token, and persistence interactions.                          |
| Credential lifecycle                                     | `stateDiagram-v2`        | Show valid lifecycle states and transitions.                                                |

## 10. Diagram source and rendering conventions

### 10.0 Rendering

The project provides a convenience script to render all diagrams to SVG artifacts:

```bash
pnpm docs:render
```

This renders all `.mmd` files in `docs/diagrams/` using the dark theme. See [docs/visualization/README.md](../visualization/README.md) for detailed rendering instructions.

### 10.1 Standalone source files

Every diagram must have its own `.mmd` file. A `.mmd` file contains raw Mermaid syntax only: no Markdown headings, no surrounding code fences, and no explanatory prose.

Example:

```text
diagrams/
├── credential-flow.mmd
├── circuit-constraints.mmd
└── replay-protection.mmd
```

Example `diagrams/credential-flow.mmd`:

```mermaid
sequenceDiagram
    actor Holder
    participant Verifier

    Holder->>Verifier: submitProof()
    Verifier-->>Holder: verificationResult
```

### 10.2 Rendered artifacts

Use Mermaid CLI (`mmdc`) to render `.mmd` source into SVG for documentation.

```bash
npx mmdc -i diagrams/credential-flow.mmd -o diagrams/credential-flow.svg -t dark
```

Use SVG as the preferred documentation artifact because it remains sharp when scaled. PNG may be generated when a target platform cannot display SVG.

### 10.3 Markdown references

Markdown documents must reference the rendered artifact, not contain Mermaid source blocks.

```markdown
## Credential verification flow

![Credential verification flow](../diagrams/credential-flow.svg)
```

Keep the diagram near its explanation. Use surrounding prose to describe scope, source files, and important assumptions.

### 10.4 Source of truth

The `.mmd` file is the canonical, editable source. SVG and PNG files are generated outputs and must not be edited manually.

When a diagram changes:
1. Edit the `.mmd` source.
2. Render the corresponding SVG.
3. Review the rendered output.
4. Update the Markdown reference or caption if needed.

Do not maintain duplicate Mermaid source in Markdown and `.mmd` files.

When a diagram is derived from implementation, reference the relevant source files in the surrounding Markdown prose.

## 11. Documentation agent rules

When creating or modifying documentation, agents must:

1. Use Mermaid exclusively. Do not introduce another diagramming language.
2. Choose the Mermaid diagram type that matches the information being communicated.
3. Prioritize readability over fitting every detail into one diagram.
4. Split oversized diagrams into focused views.
5. Preserve actual implementation behavior and terminology.
6. Group complex workflows and constraint graphs into meaningful responsibilities.
7. Separate private inputs, public inputs, and public outputs in circuit diagrams.
8. Show real data dependencies and label important edges.
9. Keep distinct cryptographic operations separate.
10. Use concise labels and notes for supporting explanations.
11. Apply neutral grayscale styling and maintain dark/light readability.
12. Embed source directly in Markdown.
13. Update affected diagrams when implementation behavior changes.
14. Verify implementation-derived diagrams against the source code before publishing.

## 12. Final quality checklist

- [ ] Mermaid is the only diagramming format used.
- [ ] The diagram has one clear purpose.
- [ ] The selected diagram type matches that purpose.
- [ ] Complex content is grouped into meaningful sections.
- [ ] Labels are concise and readable.
- [ ] Connections represent real interactions or data dependencies.
- [ ] Conditional paths use appropriate Mermaid constructs.
- [ ] Circuit inputs and outputs are classified correctly.
- [ ] Cryptographic operations are represented distinctly.
- [ ] Implementation-specific details are verified against source code.
- [ ] Grayscale styling is consistent.
- [ ] Dark and light rendering remain legible where both are supported.
- [ ] Each diagram has a standalone `.mmd` source file.
- [ ] Markdown references the generated SVG (or PNG fallback), not Mermaid source.
- [ ] Rendered artifacts are regenerated from `.mmd` source and are not edited manually.

**Golden rule: A technically accurate diagram that is difficult to read is still a bad diagram. Prioritize clarity, hierarchy, and correctness over completeness in a single visualization.**
