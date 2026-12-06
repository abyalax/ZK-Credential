# Visualization Tool Selection Guide — ZK-Credential

Decision rule for diagrams in this project (issuer/holder binding + replay protection, zk-SNARK credential verification).

## Rule

| Condition                                                                | Tool        |
| ------------------------------------------------------------------------ | ----------- |
| ≤10 nodes/steps, belongs inline in a `.md` doc (README, docs/*.md)       | **Mermaid** |
| Multi-layer / needs containers, grouping, or precise layout              | **D2**      |
| Flow, sequence, or state diagram explaining a process                    | **Mermaid** |
| System/module architecture, circuit constraint graph, reused across docs | **D2**      |

If you can sketch it on paper in under a minute with no nested layers → Mermaid.
If it needs boxes-within-boxes or >~10 interconnected elements → D2.

## Project-specific mapping

| Diagram                                                                                                                                     | Tool                      | Why                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- | ---------------------------------------------------------- |
| Issuer → Holder → Verifier credential + challenge flow                                                                                      | Mermaid `sequenceDiagram` | 3 actors, linear with on-chain challenge step, fits inline |
| Proof generation pipeline (witness → Circom circuit → snarkjs proof → on-chain verify)                                                      | Mermaid `flowchart`       | ≤6 linear steps                                            |
| Replay-protection check (challenge issued → consumed → nullifier reject)                                                                    | Mermaid `flowchart`       | Small conditional logic                                    |
| Full module architecture (Functional Core / Imperative Shell / DDD boundaries: domain core, API adapter, Hardhat contracts, Circom circuit) | **D2**                    | Multi-layer, needs containers per boundary                 |
| Circuit constraint graph (EdDSA-Poseidon issuer-sig check + holder-key binding + challenge constraint)                                      | **D2**                    | Structural, many interconnected constraints                |
| Hybrid enforcement map (on-chain issuer registry vs off-chain challenge store)                                                              | **D2**                    | Two domains, needs grouping                                |

## File conventions

- **Mermaid**: write directly inside the target `.md` file, in a ` ```mermaid ` fence. No separate file.
- **D2**: source in `diagrams/<name>.d2`, rendered to SVG and embedded:
  ```bash
  d2 diagrams/<name>.d2 diagrams/<name>.svg
  ```
  Reference the SVG with a normal `![...](diagrams/<name>.svg)` link — never inline raw D2 source in a `.md` file.

## Default when unsure

Start with Mermaid. Promote to D2 only once the diagram needs grouping/containers or stops being readable at a glance.
