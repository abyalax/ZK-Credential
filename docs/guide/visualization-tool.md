# Mermaid Documentation Standard — ZK-Credential

## 1. Purpose

Mermaid is the **exclusive diagramming tool** for this project.

All diagrams must use Mermaid syntax and be embedded directly inside Markdown documentation. This applies to:

- Sequence diagrams
- Flowcharts
- State diagrams
- Entity relationship diagrams
- System and module architecture diagrams
- Process and verification workflows

Do not introduce alternative diagramming tools or external diagram source files.

The priority is not diagram complexity or visual decoration. It is **readability, technical accuracy, and maintainability**.

---

## 2. General Diagramming Principles

Follow these principles when creating or modifying diagrams.

| Principle       | Requirement                                                       |
| --------------- | ----------------------------------------------------------------- |
| Readability     | A reader should understand the flow without studying every label. |
| Simplicity      | Avoid unnecessary nodes, participants, and connections.           |
| Grouping        | Divide complex processes into meaningful phases.                  |
| Naming          | Use descriptive participant and component names.                  |
| Direction       | Preserve a consistent reading direction.                          |
| Accuracy        | Represent actual system responsibilities and execution order.     |
| Consistency     | Reuse the same terminology across documentation.                  |
| Maintainability | Keep Mermaid source directly in the relevant `.md` file.          |

### Diagram complexity

Complexity is not a reason to switch diagramming tools.

Instead:
- Divide large workflows into smaller diagrams.
- Use `rect` to group related sequence interactions.
- Use `subgraph` to organize related flowchart components.
- Use `alt`, `opt`, and `loop` to represent conditional and repetitive behavior.
- Split unrelated concerns into separate diagrams.

---

## 3. Sequence Diagram Readability

Sequence diagrams must communicate system interactions, not merely list operations.

### 3.1 Bad example

Avoid placing the entire workflow into one uninterrupted sequence.

```mermaid
sequenceDiagram
    actor Issuer
    actor Holder
    actor Verifier
    participant Chain as On-chain (IssuerRegistry, CredentialVerifier)

    Issuer->>Chain: register-issuer (owner-only, issuerKeyHash)
    Issuer->>Holder: issue credential (EdDSA-Poseidon signed C)
    Verifier->>Verifier: challenge --verifier-id (off-chain ChallengeStore)
    Holder->>Holder: prove (credential, challenge, verifierId, threshold)
    Holder->>Verifier: Groth16 proof + public signals
    Verifier->>Chain: verifyCredential(proof, publicSignals)
    Chain-->>Verifier: issuer registered? proof valid?
    Verifier->>Verifier: consume challenge (only after proof verifies)
    Verifier-->>Holder: accepted / rejected
```

Problems:
- No visual separation between workflow phases.
- Internal operations are mixed with external interactions.
- Long message descriptions make the diagram difficult to scan.
- Challenge generation and consumption are not clearly distinguished.
- Conditional outcomes are represented as ordinary messages.
- System responsibilities are difficult to identify at a glance.

### 3.2 Recommended revision

Organize the sequence into meaningful phases.

Use:
- `autonumber` for interaction ordering.
- `rect` for phase grouping.
- `Note` for explanations and internal processing.
- `alt` for conditional execution paths.
- Separate participants for independently responsible components.

```mermaid
sequenceDiagram
    autonumber
    actor Issuer
    actor Holder
    actor Verifier
    participant Store as ChallengeStore
    participant Chain as Blockchain

    rect rgb(39, 39, 42)
        Note over Issuer,Chain: 1. Issuer Registration & Credential Issuance
        Issuer->>Chain: registerIssuer(issuerKeyHash)
        Issuer->>Holder: Issue signed credential C
    end

    rect rgb(39, 39, 42)
        Note over Holder,Store: 2. Challenge Generation
        Verifier->>Store: createChallenge(verifierId)
        Store-->>Verifier: challenge
    end

    rect rgb(39, 39, 42)
        Note over Holder: 3. Proof Generation (Local)
        Note over Holder: Generate Groth16 proof using C, challenge, verifierId, threshold
    end

    rect rgb(39, 39, 42)
        Note over Holder,Chain: 4. Proof Verification
        Holder->>Verifier: Submit proof + public signals
        Verifier->>Chain: verifyCredential(proof, publicSignals)
        Chain-->>Verifier: Verification result
    end

    rect rgb(39, 39, 42)
        Note over Verifier,Store: 5. Challenge Consumption
        alt Proof is valid
            Verifier->>Store: consumeChallenge(challenge)
            Store-->>Verifier: Consumed
            Verifier-->>Holder: Accepted
        else Proof is invalid
            Verifier-->>Holder: Rejected
        end
    end
```

The important improvement is the separation of the workflow into five understandable phases:

1. Issuer Registration & Credential Issuance
2. Challenge Generation
3. Proof Generation
4. Proof Verification
5. Challenge Consumption

The diagram should communicate these phases before the reader needs to inspect individual messages.

---

## 4. Theme and Visual Design

Use a neutral grayscale visual system.

**Allowed primary palette:**
- Black: `#09090b`
- Dark gray: `#18181b`
- Medium gray: `#27272a`
- Border gray: `#52525b`
- Secondary gray: `#71717a`
- Light gray: `#a1a1aa`
- White: `#fafafa`

Avoid unnecessary colorful backgrounds, gradients, saturated colors, and excessive visual decoration.

The same diagram must remain readable in both dark and light environments.

### 4.1 Dark theme

Use the following initialization block before the Mermaid diagram.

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

### 4.2 Light theme

Use the following initialization block for light backgrounds.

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

### 4.3 Theme selection

When documentation is rendered through an MDX environment that supports interactive components, prefer a theme toggle.

Expected behavior:

- Dark mode: dark background with light text.
- Light mode: white background with dark text.
- Both modes use identical diagram structure and content.
- Theme switching must not modify the underlying workflow.
- Avoid duplicating diagram logic where the rendering environment supports dynamic theme configuration.

If the MDX environment does not support dynamic Mermaid configuration, provide separate dark and light renderings.

For ordinary Markdown documentation without interactive support, select the theme appropriate to the documentation environment.

---

## 5. Sequence Diagram Conventions

### Participants

- Use `actor` for external entities or human roles.
- Use `participant` for software components and services.
- Give participants short, recognizable names.
- Avoid combining multiple independent components into one participant.

### Messages

Prefer concise, implementation-oriented labels.

Good:

```mermaid
Holder->>Verifier: submitProof(proof, publicSignals)
Verifier->>Chain: verifyCredential(proof, publicSignals)
```

Avoid:

```mermaid
Holder->>Verifier: Send the generated Groth16 proof and all associated public signals to the verification endpoint
```

### Internal operations

Use notes for operations that do not represent communication between independent participants.

```mermaid
Note over Holder: Generate proof locally
```

Do not create artificial self-messages just to describe internal processing.

### Conditional execution

Use `alt` and `else` for mutually exclusive execution paths.

```mermaid
alt Proof is valid
    Verifier-->>Holder: Accepted
else Proof is invalid
    Verifier-->>Holder: Rejected
end
```

### Optional operations

Use `opt` when an operation may or may not occur.

### Repetitive operations

Use `loop` to represent repeated execution.

---

## 6. Flowchart Conventions

For process diagrams:

- Use `flowchart TD` for top-to-bottom workflows.
- Use `flowchart LR` for short horizontal pipelines.
- Use `subgraph` to group related responsibilities.
- Use decision nodes only when a real branching condition exists.
- Keep node descriptions concise.
- Avoid unnecessary crossing connections.

Example:

```mermaid
flowchart TD
    A["Credential Input"] --> B["Validate Issuer Signature"]
    B --> C{"Signature Valid?"}

    C -->|Yes| D["Verify Holder-Key Binding"]
    C -->|No| E["Reject Credential"]

    D --> F{"Holder Binding Valid?"}
    F -->|Yes| G["Generate Proof"]
    F -->|No| E

    G --> H["Submit Proof"]
```

---

## 7. Project-Specific Diagram Mapping

All diagrams in this project must use Mermaid.

| Diagram                                                  | Mermaid type                |
| -------------------------------------------------------- | --------------------------- |
| Issuer → Holder → Verifier credential and challenge flow | `sequenceDiagram`           |
| Proof generation pipeline                                | `flowchart`                 |
| Replay-protection workflow                               | `flowchart`                 |
| Full module architecture                                 | `flowchart` with `subgraph` |
| Circuit constraint relationships                         | `flowchart`                 |
| On-chain vs. off-chain responsibilities                  | `flowchart` with `subgraph` |
| Authentication and authorization flow                    | `sequenceDiagram`           |
| Credential lifecycle                                     | `stateDiagram-v2`           |

For complex diagrams, split the subject into smaller, independently understandable diagrams instead of creating one oversized visualization.

---

## 8. File Conventions

Mermaid diagrams must be embedded directly in the relevant Markdown document.

Example:

```text
docs/
├── architecture.md
├── credential-flow.md
├── proof-generation.md
├── replay-protection.md
└── authentication.md
```

Use standard fenced Mermaid blocks:

````markdown
```mermaid
sequenceDiagram
    actor Holder
    actor Verifier

    Holder->>Verifier: submitProof()
    Verifier-->>Holder: verificationResult
```
````

Do not create separate diagram source files or maintain a second diagramming format.

---

## 9. Default Rules for Documentation Agents

When an AI agent creates or modifies project documentation, it must follow these rules:

1. **Mermaid only.** Never introduce D2, PlantUML, Graphviz, or other diagramming languages.
2. **Readability first.** A diagram must be understandable at a glance.
3. **Group complex workflows.** Use meaningful phases instead of one uninterrupted sequence.
4. **Preserve technical accuracy.** Never invent interactions or execution responsibilities for visual simplicity.
5. **Use grayscale styling.** Prefer neutral colors over decorative palettes.
6. **Support dark and light themes.** Both must maintain sufficient contrast.
7. **Use concise labels.** Put detailed explanations in notes or surrounding documentation.
8. **Embed diagrams in Markdown.** Avoid external diagram source files.
9. **Split oversized diagrams.** Do not sacrifice readability to fit an entire system into one visualization.
10. **Keep diagrams synchronized.** When implementation behavior changes, update the corresponding diagrams.

### Final quality checklist

Before committing documentation, verify:

- [ ] All diagrams use Mermaid.
- [ ] Participants and components have clear names.
- [ ] Sequence interactions follow the actual execution order.
- [ ] Complex workflows are divided into logical phases.
- [ ] Conditional paths use appropriate Mermaid constructs.
- [ ] Internal operations are not represented as misleading external interactions.
- [ ] Diagram labels are concise.
- [ ] Dark and light themes remain readable.
- [ ] No alternative diagramming tool or source format is introduced.

**Golden rule: A technically accurate diagram that is difficult to read is still a bad diagram. Prioritize clarity over completeness in a single visualization.**