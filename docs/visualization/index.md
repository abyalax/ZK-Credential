# ZK-Credential Visualizations

All diagrams rendered from Mermaid source files in `docs/diagrams/`.

---


## challenge lifecycle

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
    "tertiaryColor": "#18181b"
  }
}}%%
stateDiagram-v2
    [*] --> Issued: createChallenge()
    Issued --> Consumed: Successful verification
    Issued --> Expired: TTL expires
    Consumed --> [*]: Challenge stays used
    Expired --> [*]: Challenge invalid

    note right of Issued
        consumedAt = undefined
        expiresAt = now + ttlMs
    end note

    note right of Consumed
        consumedAt = timestamp
        Stays consumed even if expired
    end note

    note right of Expired
        now >= expiresAt
        Cannot be used
    end note

```

---

## challenge validation flow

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
    "tertiaryColor": "#18181b"
  }
}}%%
flowchart TD
    A[Start Evaluation] --> B{Challenge exists?}
    B -->|No| C[CHALLENGE_UNKNOWN]
    B -->|Yes| D{Verifier ID matches?}
    D -->|No| E[CHALLENGE_VERIFIER_MISMATCH]
    D -->|Yes| F{Already consumed?}
    F -->|Yes| G[CHALLENGE_ALREADY_USED]
    F -->|No| H{Expired?}
    H -->|Yes| I[CHALLENGE_EXPIRED]
    H -->|No| J[Challenge Valid]

    C --> K[Reject]
    E --> K
    G --> K
    I --> K
    J --> L[Accept]

```

---

## circuit constraints full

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
    "fontFamily": "Inter, sans-serif"
  },
  "flowchart": {
    "curve": "linear",
    "nodeSpacing": 35,
    "rankSpacing": 45,
    "htmlLabels": true
  }
}}%%
flowchart TB
    subgraph INPUTS["Circuit Inputs"]
        direction LR

        subgraph PRIVATE["Private Inputs"]
            direction TB
            ATTRS["Credential Attributes<br/>id · issuerId · holderPublicKey<br/>studentNumber · fullName · degree<br/>graduationDate · gpa · issuedAt"]
            SIG["Issuer Signature<br/>Ax · Ay · R8x · R8y · S"]
            HOLDER["holderPrivateKey"]
        end

        subgraph PUBLIC["Public Inputs"]
            direction TB
            THRESHOLD["gpaThreshold"]
            CHALLENGE["challenge"]
            VERIFIER["verifierId"]
        end
    end

    subgraph CONSTRAINTS["Constraint Verification"]
        direction LR

        subgraph CREDENTIAL["1. Credential Validation"]
            direction TB
            GPA["GpaThreshold<br/>0 ≤ gpa ≤ 400<br/>gpa ≥ gpaThreshold"]
            COMMIT["Poseidon(9)<br/>Credential Commitment C"]
        end

        subgraph ISSUER["2. Issuer Authentication"]
            direction TB
            HASH["Poseidon(2)<br/>issuerKeyHash = Poseidon(Ax, Ay)"]
            EDDSA["EdDSAPoseidonVerifier<br/>verify(Ax, Ay, R8x, R8y, S, C)"]
        end

        subgraph HOLDER_BIND["3. Holder-Key Binding"]
            direction TB
            KEY["Poseidon(1)<br/>Poseidon(holderPrivateKey)<br/>=== holderPublicKey"]
        end

        subgraph REPLAY["4. Replay Protection"]
            direction TB
            BIND["ReplayBinding<br/>challenge² · verifierId²"]
        end
    end

    OUTPUT["Public Output<br/>issuerKeyHash"]

    ATTRS --> GPA
    THRESHOLD --> GPA

    ATTRS --> COMMIT
    SIG --> HASH
    SIG --> EDDSA
    COMMIT -->|Message M = C| EDDSA

    ATTRS -->|holderPublicKey| KEY
    HOLDER --> KEY

    CHALLENGE --> BIND
    VERIFIER --> BIND

    HASH --> OUTPUT

    classDef input fill:#27272a,stroke:#71717a,color:#e4e4e7
    classDef constraint fill:#18181b,stroke:#52525b,color:#e4e4e7
    classDef output fill:#fafafa,stroke:#a1a1aa,color:#18181b

    class ATTRS,SIG,HOLDER,THRESHOLD,CHALLENGE,VERIFIER input
    class GPA,COMMIT,HASH,EDDSA,KEY,BIND constraint
    class OUTPUT output

    style INPUTS fill:#18181b,stroke:#52525b,color:#e4e4e7
    style PRIVATE fill:#18181b,stroke:#52525b,color:#e4e4e7
    style PUBLIC fill:#18181b,stroke:#52525b,color:#e4e4e7
    style CONSTRAINTS fill:#09090b,stroke:#52525b,color:#e4e4e7
    style CREDENTIAL fill:#18181b,stroke:#52525b,color:#e4e4e7
    style ISSUER fill:#18181b,stroke:#52525b,color:#e4e4e7
    style HOLDER_BIND fill:#18181b,stroke:#52525b,color:#e4e4e7
    style REPLAY fill:#18181b,stroke:#52525b,color:#e4e4e7

```

---

## combined security model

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
    "tertiaryColor": "#18181b"
  }
}}%%
graph TD
    A[Presentation] --> B[Replay Protection]
    A --> C[Signature Binding]

    B --> B1[Challenge state tracking]
    B --> B2[Single-use enforcement]
    B --> B3[Verifier scoping]
    B --> B4[TTL expiration]

    C --> C1[Cryptographic signature]
    C --> C2[Nonce binding]
    C --> C3[Audience binding]
    C --> C4[Disclosure hash binding]

    B1 --> D[Prevents state-based replay]
    B2 --> D
    B3 --> D
    B4 --> D

    C1 --> E[Prevents crypto-based replay]
    C2 --> E
    C3 --> E
    C4 --> E

    D --> F[Multi-layered security]
    E --> F

```

---

## consumption timing security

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
    "tertiaryColor": "#18181b"
  }
}}%%
flowchart TD
    A[Holder has valid challenge] --> B[Attacker submits forged proof]
    B --> C{Proof valid?}
    C -->|No| D[Proof verification fails]
    D --> E[Challenge NOT consumed]
    E --> F[Holder can still use<br/>same challenge]
    F --> G[Holder submits valid proof]
    G --> H{Proof valid?}
    H -->|Yes| I[Challenge consumed]
    I --> J[Verification succeeds]

```

---

## credential challenge flow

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

---

## holder key binding flow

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
sequenceDiagram
    participant Holder
    participant Issuer
    participant Verifier

    Note over Holder: Generate Ed25519 Key Pair
    Holder->>Holder: public_key + private_key

    Note over Holder,Issuer: Issuance Phase
    Holder->>Issuer: public_key
    Issuer->>Issuer: Embed public_key in credential
    Issuer->>Holder: Credential (with embedded public_key)

    Note over Holder,Verifier: Presentation Phase
    Holder->>Holder: Sign presentation with private_key
    Holder->>Verifier: Presentation + Signature

    Note over Verifier: Verification Phase
    Verifier->>Verifier: Extract public_key from credential
    Verifier->>Verifier: Verify signature with public_key
    alt Signature Valid
        Verifier->>Verifier: Accept presentation
    else Signature Invalid
        Verifier->>Verifier: Reject presentation
    end

```

---

## hybrid enforcement map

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
    "tertiaryColor": "#18181b"
  }
}}%%
flowchart LR
    subgraph OnChain["On-chain"]
        Registry["IssuerRegistry<br/>isTrusted(issuerKeyHash)<br/>owner-only registration"]
        Groth["Groth16Verifier<br/>(generated, full variant)"]
        CredVerifier["CredentialVerifier<br/>verifyCredential(proof, publicSignals)"]
    end

    subgraph OffChain["Off-chain"]
        Store["ChallengeStore<br/>verifier-scoped, single-use, time-limited"]
        VerifierSvc["Verifier service<br/>(domain checks, challenge lifecycle)"]
        HolderProc["Holder<br/>(local proof generation)"]
    end

    VerifierSvc -- "1. createChallenge" --> Store
    HolderProc -- "2. submit proof referencing challenge" --> VerifierSvc
    VerifierSvc -- "3. verifyCredential" --> CredVerifier
    CredVerifier -- "lookup issuerKeyHash" --> Registry
    CredVerifier -- "verifyProof" --> Groth
    CredVerifier -- "result" --> VerifierSvc
    VerifierSvc -- "4. consumeChallenge<br/>(only if proof valid)" --> Store

```

---

## key binding jwt structure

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
    "tertiaryColor": "#18181b"
  }
}}%%
graph LR
    A[Key-Binding JWT] --> B[Header]
    A --> C[Payload]
    A --> D[Signature]

    B --> B1[alg: EdDSA]
    B --> B2[typ: kb+jwt]

    C --> C1[iat: timestamp]
    C --> C2[aud: verifier_id]
    C --> C3[nonce: challenge]
    C --> C4[sd_hash: disclosure_hash]

    D --> D1[EdDSA Signature<br/>Signed with holder private key]

    C3 --> E[Prevents replay]
    C2 --> F[Prevents cross-verifier reuse]
    C4 --> G[Prevents disclosure tampering]
    C1 --> H[Enforces time window]

```

---

## module architecture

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
    "tertiaryColor": "#18181b"
  }
}}%%
flowchart TD
    subgraph Interfaces["interfaces/"]
        CLI["CLI commands"]
        HTTP["HTTP (Express simulation server)"]
        Comp["composition (config, container)"]
    end

    subgraph Infrastructure["infrastructure/ (adapters)"]
        Persist["persistence<br/>(credential/challenge stores)"]
        ProofSys["proof-system<br/>(snarkjs ProofEngine)"]
        Crypto["cryptography + key-management<br/>(EdDSA-Poseidon signer, holder keys)"]
        Chain["chain<br/>(viem: IssuerRegistry, CredentialVerifier)"]
    end

    subgraph Application["application/"]
        UseCases["use-cases (make* factories)"]
        Ports["ports"]
    end

    subgraph Domain["domain/ (functional core, pure)"]
        Credential["credential"]
        Issuer["issuer"]
        Holder["holder"]
        Proof["proof"]
        Verification["verification"]
    end

    Shared["shared/<br/>Result, Brand, errors, utils"]
    Circuits["circuits/<br/>Circom sources + setup"]
    Contracts["contracts/<br/>Hardhat (Solidity)"]

    Interfaces --> Infrastructure
    Infrastructure --> Application
    Application --> Domain
    Domain --> Shared

    ProofSys -. "generated wasm + zkey" .-> Circuits
    Chain -. "ABI + deployed bytecode" .-> Contracts

```

---

## proof generation pipeline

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
    "tertiaryColor": "#18181b"
  }
}}%%
flowchart LR
    A[Inputs: attributes, holderPrivateKey,<br/>challenge, verifierId] --> B[Witness generation<br/>circom wasm witness calculator]
    B --> C["full.circom constraints<br/>(issuer-sig + holder-key + challenge)"]
    C --> D[snarkjs Groth16 prove]
    D --> E[Proof + public signals]
    E --> F["On-chain verify<br/>(CredentialVerifier → Groth16Verifier,<br/>IssuerRegistry lookup)"]

```

---

## replay protection check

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
    "tertiaryColor": "#18181b"
  }
}}%%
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

---

## sd jwt structure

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
    "tertiaryColor": "#18181b"
  }
}}%%
graph TD
    A[SD-JWT Presentation] --> B[Issuer JWT]
    A --> C[Disclosures]
    A --> D[Key-Binding JWT]

    B --> B1[Header: alg=EdDSA, typ=dc+sd-jwt]
    B --> B2[Payload: iss, iat, vct, _sd_alg, _sd, cnf]
    B --> B3[Signature: Issuer signed]

    B2 --> E[cnf claim]
    E --> E1[holder public key in JWK format]

    C --> C1[Disclosure 1: salt, name, value]
    C --> C2[Disclosure 2: salt, name, value]
    C --> C3[Disclosure N: salt, name, value]

    D --> D1[Header: alg=EdDSA, typ=kb+jwt]
    D --> D2[Payload: iat, aud, nonce, sd_hash]
    D --> D3[Signature: Holder signed with private key]

    D2 --> F[sd_hash]
    F --> F1[SHA-256 of JWT + Disclosures]

```

---

## selective disclosure protection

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
    "tertiaryColor": "#18181b"
  }
}}%%
graph TD
    A[Presentation] --> B[Issuer JWT]
    A --> C[Selected Disclosures]
    A --> D[Key-Binding JWT]

    C --> C1[Disclosure: gpa]
    C --> C2[Disclosure: degree]

    D --> D1[sd_hash = SHA256<br/>JWT + Disclosures]

    E[Attacker Attempts] --> F[Add disclosure]
    E --> G[Remove disclosure]
    E --> H[Swap disclosures]

    F --> I[Hash mismatch]
    G --> I
    H --> I

    I --> J[Verification fails<br/>KEY_BINDING_HASH_MISMATCH]

```

---

## signature binding flow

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
sequenceDiagram
    participant Holder
    participant Verifier

    Note over Verifier: Issue Challenge
    Verifier->>Verifier: Generate nonce
    Verifier->>Holder: nonce + verifier_id

    Note over Holder: Create Presentation
    Holder->>Holder: Select disclosures
    Holder->>Holder: Compute sd_hash = SHA256(jwt + disclosures)
    Holder->>Holder: Sign key-binding JWT<br/>{nonce, verifier_id, sd_hash, iat}
    Holder->>Verifier: Presentation with key-binding JWT

    Note over Verifier: Verify Binding
    Verifier->>Verifier: Extract nonce and aud from key-binding
    Verifier->>Verifier: Check challenge exists and is unused
    Verifier->>Verifier: Verify signature with holder public key
    Verifier->>Verifier: Verify sd_hash matches presentation
    Verifier->>Verifier: Verify aud matches verifier_id
    alt All checks pass
        Verifier->>Verifier: Accept presentation
    else Any check fails
        Verifier->>Verifier: Reject presentation
    end

```

---

## verification flow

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
sequenceDiagram
    participant Verifier
    participant Holder
    participant ChallengeStore
    participant ProofEngine

    Note over Verifier: Issue Challenge
    Verifier->>ChallengeStore: createChallenge(nonce, verifierId, ttl)
    ChallengeStore-->>Verifier: Challenge (nonce)
    Verifier->>Holder: Return nonce

    Note over Holder: Create Presentation
    Holder->>Holder: Sign presentation with nonce
    Holder->>Verifier: Submit presentation

    Note over Verifier: Validate Challenge
    Verifier->>ChallengeStore: lookupChallenge(nonce)
    ChallengeStore-->>Verifier: StoredChallenge
    Verifier->>Verifier: evaluateChallenge()

    alt Challenge invalid
        Verifier-->>Holder: Reject (challenge error)
    else Challenge valid
        Note over Verifier: Verify Proof
        Verifier->>ProofEngine: verifyProof(proof)
        ProofEngine-->>Verifier: ProofResult

        alt Proof invalid
            Note over Verifier: Do NOT consume challenge
            Verifier-->>Holder: Reject (proof error)
        else Proof valid
            Verifier->>ChallengeStore: consumeChallenge(nonce)
            ChallengeStore-->>Verifier: Success
            Verifier-->>Holder: Accept
        end
    end

```


