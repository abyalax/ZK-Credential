# Replay Protection

> **Security Feature:** Challenge-based single-use presentation enforcement
> **Implementation:** Domain challenge system with TTL and verifier scoping
> **Status:** Implemented

## Overview

Replay protection prevents credential presentations from being reused across multiple verification attempts. This is achieved through a challenge-based system where verifiers issue single-use, time-limited nonces that holders must include in their presentations.

## Purpose

Replay protection addresses the following security requirements:

1. **Freshness assurance:** Each presentation must be fresh, not a replay of a previous one
2. **Single-use enforcement:** A valid presentation cannot be reused successfully
3. **Verifier isolation:** A presentation cannot be moved between different verifiers
4. **Time-bounding:** Presentations have a limited validity window

## Challenge Lifecycle

```mermaid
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

## Implementation

### Domain Model

The challenge system is implemented as pure domain logic in `src/domain/verification/challenge.ts`:

```typescript
export type ChallengeValue = Brand<string, 'ChallengeValue'>;
export type VerifierId = Brand<string, 'VerifierId'>;

export interface Challenge {
  readonly value: ChallengeValue;
  readonly verifierId: VerifierId;
  readonly issuedAt: number;        // Epoch milliseconds
  readonly expiresAt: number;       // Epoch milliseconds
}

export interface StoredChallenge {
  readonly challenge: Challenge;
  readonly consumedAt: number | undefined;  // Undefined while unused
}
```

**Challenge Lifecycle:**

1. **Issued:** Challenge created with value, verifier ID, and expiration time
2. **Consumed:** Marked as used after successful verification
3. **Expired:** Automatically invalid after TTL expires

### Challenge Creation

```typescript
export const createChallenge = ({ value, verifierId, now, ttlMs }: CreateChallengeParams): Challenge => ({
  value,
  verifierId,
  issuedAt: now,
  expiresAt: now + ttlMs,
});
```

**Parameters:**

| Parameter | Type | Purpose |
| --------- | ---- | ------- |
| `value` | `ChallengeValue` | Cryptographic nonce (random string) |
| `verifierId` | `VerifierId` | Verifier identifier for scoping |
| `now` | `number` | Current timestamp (epoch ms) |
| `ttlMs` | `number` | Time-to-live in milliseconds |

### Challenge Evaluation

```typescript
export const evaluateChallenge = ({
  stored,
  expectedVerifierId,
  now,
}: EvaluateChallengeParams): Result<Challenge, ChallengeRejection> => {
  if (!stored) return err('CHALLENGE_UNKNOWN');
  if (stored.challenge.verifierId !== expectedVerifierId) return err('CHALLENGE_VERIFIER_MISMATCH');
  if (stored.consumedAt !== undefined) return err('CHALLENGE_ALREADY_USED');
  if (now >= stored.challenge.expiresAt) return err('CHALLENGE_EXPIRED');
  return ok(stored.challenge);
};
```

**Validation Rules (in order):**

1. **Existence check:** Challenge must have been issued
2. **Verifier scoping:** Challenge must be for the expected verifier
3. **Single-use check:** Challenge must not have been consumed
4. **Freshness check:** Challenge must not have expired

### Challenge Validation Flow

```mermaid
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

    style J fill:#9f9,stroke:#333,stroke-width:2px
    style C fill:#f99,stroke:#333,stroke-width:2px
    style E fill:#f99,stroke:#333,stroke-width:2px
    style G fill:#f99,stroke:#333,stroke-width:2px
    style I fill:#f99,stroke:#333,stroke-width:2px
```

### Challenge Status

```typescript
export type ChallengeStatus = 'issued' | 'consumed' | 'expired';

export const challengeStatus = (stored: StoredChallenge, now: number): ChallengeStatus => {
  if (stored.consumedAt !== undefined) return 'consumed';
  if (now >= stored.challenge.expiresAt) return 'expired';
  return 'issued';
};
```

**Status Priority:** `consumed` wins over `expired`. A used challenge stays used even after its time limit passes. This prevents race conditions where an attacker might try to reuse an expired challenge.

## Error Handling

The system defines specific rejection reasons for replay-protection failures:

```typescript
export type ChallengeRejection =
  | 'CHALLENGE_UNKNOWN'          // Challenge was never issued
  | 'CHALLENGE_VERIFIER_MISMATCH' // Challenge belongs to different verifier
  | 'CHALLENGE_ALREADY_USED'     // Challenge already consumed
  | 'CHALLENGE_EXPIRED';         // Challenge past TTL
```

## Integration with Verification Flow

### Verification Sequence

1. **Verifier issues challenge:**
   - Generates random nonce
   - Stores with verifier ID and expiration
   - Returns challenge to holder

2. **Holder creates presentation:**
   - Includes challenge nonce in signature binding
   - Submits presentation to verifier

3. **Verifier validates:**
   - Looks up challenge in storage
   - Evaluates challenge rules
   - If valid, proceeds to proof verification
   - Only after successful proof verification, marks challenge as consumed

### Verification Flow Diagram

```mermaid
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

### Consumption Timing

**Critical security property:** The challenge is consumed only after the proof verifies successfully.

```typescript
// In verification use case (simplified)
const challengeResult = evaluateChallenge({ stored, expectedVerifierId, now });
if (!challengeResult.ok) return challengeResult;

const proofResult = await verifyProof(proof, publicInputs);
if (!proofResult.ok) {
  // Do NOT consume challenge - allow retry with same challenge
  return proofResult;
}

// Only consume after successful verification
await challengeStore.consume(challengeValue);
```

This prevents an attacker from burning a valid challenge by submitting invalid proofs.

### Consumption Timing Security

```mermaid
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

    style E fill:#9f9,stroke:#333,stroke-width:2px
    style D fill:#f99,stroke:#333,stroke-width:2px
    style I fill:#ff9,stroke:#333,stroke-width:2px
```

## Storage and Persistence

### In-Memory (Tests and Benchmarks)

Tests use an in-memory challenge store for fast execution without persistence overhead.

### File-Based (CLI)

The CLI persists challenges as JSON under `.zk-state/` through file stores, following the local-first operating model.

### SQLite (Future HTTP)

The HTTP authentication architecture proposes SQLite persistence for challenges (see `docs/architecture/authentication.md`), though this is not yet implemented.

## Security Properties

### Replay Prevention Guarantees

1. **Single-use:** A challenge can only succeed once
2. **Verifier-scoped:** Challenges cannot be moved between verifiers
3. **Time-limited:** Challenges have a bounded validity window
4. **Freshness:** Each verification requires a new challenge

### Threat Mitigation

| Threat | Mitigation |
| ------ | ---------- |
| Proof replay | Challenge single-use prevents reuse |
| Cross-verifier leakage | Verifier ID scoping prevents migration |
| Delayed replay | TTL expiration prevents stale acceptance |
| Challenge theft | Local-only deployment limits exposure |
| Challenge exhaustion | Verifier can issue new challenges |

### TTL Configuration

**Default TTL:** 5 minutes (300,000 ms)

This balances:
- **Security:** Short window limits replay window
- **Usability:** Sufficient time for holder to create and submit proof
- **Network latency:** Accommodates reasonable network delays

The TTL can be configured per deployment based on threat model and user experience requirements.

## Testing

### Security Tests

Comprehensive adversarial tests in `tests/security/replay-protection.test.ts`:

**Same proof presented twice:**

```typescript
it('rejects the same proof presented twice', async () => {
  const h = createHarness();
  const proof = await h.presentProof(await h.issueTestCredential());

  expect((await h.verifyCredential({ proof, policy })).ok).toBe(true);
  expect(await h.verifyCredential({ proof, policy })).toEqual({
    ok: false,
    error: 'CHALLENGE_ALREADY_USED',
  });
});
```

**Cross-verifier replay:**

```typescript
it('rejects a proof replayed at a different verifier', async () => {
  const h = createHarness();
  const proof = await h.presentProof(await h.issueTestCredential(), verifierA);

  const result = await h.verifyCredential({
    proof,
    policy: { verifierId: verifierB, requiredGpaThreshold: gpa(300) },
  });

  expect(result).toEqual({ ok: false, error: 'CHALLENGE_VERIFIER_MISMATCH' });
});
```

**Expired challenge:**

```typescript
it('rejects an expired challenge', async () => {
  const h = createHarness();
  const proof = await h.presentProof(await h.issueTestCredential());

  h.clock.advance(5 * 60 * 1000);  // Advance 5 minutes

  expect(await h.verifyCredential({ proof, policy })).toEqual({
    ok: false,
    error: 'CHALLENGE_EXPIRED',
  });
});
```

**Unknown challenge:**

```typescript
it('rejects a proof with a challenge the verifier never issued', async () => {
  const h = createHarness();
  const proof = await h.presentProof(await h.issueTestCredential());
  const forged = {
    ...proof,
    publicSignals: { ...proof.publicSignals, challenge: 'unknown' as never },
  };

  expect(await h.verifyCredential({ proof: forged, policy })).toEqual({
    ok: false,
    error: 'CHALLENGE_UNKNOWN',
  });
});
```

**Invalid proof does not burn challenge:**

```typescript
it('does not burn the challenge when the proof is invalid', async () => {
  const h = createHarness();
  const proof = await h.presentProof(await h.issueTestCredential());
  const forged = { ...proof, payload: FORGED_PAYLOAD };

  expect(await h.verifyCredential({ proof: forged, policy })).toEqual({
    ok: false,
    error: 'PROOF_INVALID',
  });
  // The legitimate holder can still use the same challenge afterwards.
  expect((await h.verifyCredential({ proof, policy })).ok).toBe(true);
});
```

## Architecture Integration

### Layering

Replay protection follows the repository's layered architecture:

- **Domain layer:** Pure challenge evaluation rules (`src/domain/verification/challenge.ts`)
- **Application layer:** Use cases orchestrate challenge lifecycle
- **Infrastructure layer:** Storage adapters (in-memory, file, SQLite)
- **Interface layer:** CLI and HTTP endpoints expose challenge operations

### Dependencies

The domain layer has no dependencies on:
- I/O operations
- Clock (time is injected as a parameter)
- Randomness (nonce is generated in infrastructure)
- Storage (challenge lookup is injected)

This keeps the core rules testable and deterministic.

### Clock and Randomness Ports

Time and randomness are injected through ports:

```typescript
export interface CreateChallengeParams {
  readonly value: ChallengeValue;      // From Randomness port
  readonly verifierId: VerifierId;
  readonly now: number;                // From Clock port
  readonly ttlMs: number;
}
```

This follows the architecture convention that time and randomness never come from globals in the core.

## Comparison with Signature Binding

Replay protection and signature binding work together but address different threats:

| Aspect | Replay Protection | Signature Binding |
| ------ | ----------------- | ----------------- |
| **Purpose** | Prevent reuse of presentations | Bind presentation to parameters |
| **Mechanism** | Challenge state tracking | Cryptographic signature |
| **Scope** | System-level enforcement | Presentation-level enforcement |
| **Threat** | Proof replay across time/verifier | Parameter tampering/leakage |
| **State** | Requires state storage | Stateless verification |

**Combined security model:**
1. Replay protection ensures the presentation is fresh and single-use
2. Signature binding ensures the presentation is cryptographically bound to the challenge
3. Together, they prevent both state-based and cryptographic-based replay attacks

### Combined Security Model

```mermaid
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

    style B fill:#bbf,stroke:#333,stroke-width:2px
    style C fill:#f9f,stroke:#333,stroke-width:2px
    style F fill:#9f9,stroke:#333,stroke-width:2px
```

## Best Practices

### Challenge Generation

- Use cryptographically secure random number generation
- Ensure sufficient entropy (minimum 128 bits recommended)
- Never reuse challenge values
- Generate challenges in the infrastructure layer through the `Randomness` port

### TTL Selection

Choose TTL based on:
- **Threat model:** Shorter TTL for high-security scenarios
- **User experience:** Longer TTL for better usability
- **Network conditions:** Account for latency in deployment environment
- **Proof generation time:** Consider worst-case ZK proof generation time

### Verifier ID Design

- Use stable, unique identifiers for verifiers
- Avoid verifier ID collisions across deployments
- Consider hierarchical verifier IDs for multi-tenant scenarios
- Document verifier ID assignment policy

### Storage Cleanup

Implement periodic cleanup of:
- Expired challenges (after some grace period)
- Consumed challenges (after audit retention period)
- Unknown/stale challenge entries

This prevents unbounded storage growth while maintaining audit trails.

## References

- **Domain model:** `src/domain/verification/challenge.ts`
- **Security tests:** `tests/security/replay-protection.test.ts`
- **Test harness:** `tests/support/harness.ts`
- **Architecture overview:** `docs/architecture/overview.md` (line 32-33)
- **Signature binding:** `docs/architecture/signature-binding.md`
- **Holder key binding:** `docs/architecture/holder-key-binding.md`
