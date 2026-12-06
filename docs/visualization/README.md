# Visualizations

Diagrams for ZK-Credential, following the tool choice in
[docs/guide/visualization-tool.md](../guide/visualization-tool.md). Mermaid diagrams render inline
below; D2 diagrams are pre-rendered SVGs in [`diagrams/`](diagrams) with their source `.d2` files
next to them. See the [root README](../../README.md#installing-d2-diagrams) for installing D2 to
regenerate them.

## Issuer → Holder → Verifier credential + challenge flow

```mermaid
%%{init: {
  "theme": "dark",
  "themeVariables": {
    "background": "#09090b",
    "primaryColor": "#27272a",
    "primaryTextColor": "#e4e4e7",
    "primaryBorderColor": "#52525b",
    "lineColor": "#71717a",
    "secondaryColor": "#1e293b",
    "tertiaryColor": "#27272a",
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
sequenceDiagram
    autonumber
    actor Issuer
    actor Holder
    actor Verifier
    participant Store as ChallengeStore
    participant Chain as Blockchain

    rect rgb(30, 41, 59)
        Note over Issuer,Chain: 1. Issuer Registration & Credential Issuance
        Issuer->>Chain: registerIssuer(issuerKeyHash)
        Issuer->>Holder: Issue signed credential C
    end

    rect rgb(39, 39, 42)
        Note over Holder,Store: 2. Challenge Generation
        Verifier->>Store: createChallenge(verifierId)
        Store-->>Verifier: challenge
    end

    rect rgb(28, 48, 40)
        Note over Holder: 3. Proof Generation (Local)
        Note over Holder: Generate Groth16 proof using C, challenge, verifierId, threshold
    end

    rect rgb(55, 42, 30)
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


## Proof generation pipeline

```mermaid
flowchart LR
    A[Inputs: attributes, holderPrivateKey,<br/>challenge, verifierId] --> B[Witness generation<br/>circom wasm witness calculator]
    B --> C["full.circom constraints<br/>(issuer-sig + holder-key + challenge)"]
    C --> D[snarkjs Groth16 prove]
    D --> E[Proof + public signals]
    E --> F["On-chain verify<br/>(CredentialVerifier → Groth16Verifier,<br/>IssuerRegistry lookup)"]
```

## Replay-protection check

```mermaid
flowchart TD
    A[Verifier issues challenge] --> B["ChallengeStore: unconsumed,<br/>verifier-scoped, time-limited"]
    B --> C[Holder submits proof referencing challenge]
    C --> D{Correct verifier,<br/>not expired,<br/>not already consumed?}
    D -- no --> E["Reject<br/>(CHALLENGE_ALREADY_USED / EXPIRED / WRONG_VERIFIER)"]
    D -- yes --> F[Verify Groth16 proof]
    F -- invalid --> G[Reject: PROOF_INVALID<br/>challenge stays unconsumed]
    F -- valid --> H[Consume challenge]
    H --> I[Accept]
```

## Full module architecture

Functional Core / Imperative Shell + lightweight DDD boundaries, from
[docs/architecture/overview.md](../architecture/overview.md).

![Module architecture](diagrams/module-architecture.svg)

Source: [`diagrams/module-architecture.d2`](diagrams/module-architecture.d2)

## Circuit constraint graph (`full` variant)

EdDSA-Poseidon issuer-signature check, holder-key binding, and the replay-protection public
signals, from [docs/protocol/protocol.md](../protocol/protocol.md).

![Circuit constraint graph](diagrams/circuit-constraint-graph.svg)

Source: [`diagrams/circuit-constraint-graph.d2`](diagrams/circuit-constraint-graph.d2)

## Hybrid enforcement map

On-chain issuer registry vs. off-chain challenge store.

![Hybrid enforcement map](diagrams/hybrid-enforcement-map.svg)

Source: [`diagrams/hybrid-enforcement-map.d2`](diagrams/hybrid-enforcement-map.d2)
