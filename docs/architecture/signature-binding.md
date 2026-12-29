# Signature Binding (presentation signing, SD-JWT baseline)

> **Security Feature:** Presentation parameter binding through cryptographic signatures
> **Implementation:** SD-JWT key-binding JWT. The ZK system has no presentation signature.
> **Status:** Implemented

> **Not the same as "issuer signature binding".** In the thesis, issuer signature binding means the circuit
> verifies the issuer's EdDSA-Poseidon signature over the credential commitment
> (`circuits/src/templates/issuer.circom`, [protocol.md](../protocol/protocol.md)). This document is about the
> holder signing a presentation, which only the SD-JWT baseline does.

## Overview

Signature binding ensures that a credential presentation is cryptographically bound to specific presentation parameters such as the verifier's nonce, audience identifier, and the exact set of disclosed claims. This prevents attackers from reusing or tampering with presentations across different contexts.

## Purpose

Signature binding addresses the following security requirements:

1. **Context isolation:** A presentation intended for one verifier cannot be reused for another
2. **Claim integrity:** The disclosed claims cannot be modified after the holder signs
3. **Freshness assurance:** Presentations are bound to fresh, single-use nonces
4. **Audience scoping:** Presentations are scoped to a specific verifier or audience

## Signature Binding Flow

![Signature Binding Flow](../diagrams/signature-binding-flow.svg)

## Implementation

### SD-JWT Key-Binding JWT

The SD-JWT baseline implements signature binding through a key-binding JWT that the holder signs over the presentation.

**Key-Binding JWT Structure** (`packages/cryptography/src/sd-jwt/sd-jwt.ts`):

```typescript
const keyBinding = signJwt(
  { alg: 'EdDSA', typ: KEY_BINDING_TYP },  // Header
  {                                         // Payload
    iat: input.issuedAt,                   // Issued-at timestamp
    aud: input.audience,                   // Audience (verifier ID)
    nonce: input.nonce,                    // Challenge nonce
    sd_hash: sha256(prefix)                // Hash of the disclosure set
  },
  input.holderPrivateKey,                  // Holder's signing key
);
```

**Binding Parameters:**

| Parameter | Purpose | Security Impact |
| --------- | ------- | --------------- |
| `nonce` | Binds to a fresh challenge | Prevents replay attacks |
| `aud` | Binds to specific verifier | Prevents cross-verifier reuse |
| `sd_hash` | Binds to exact disclosure set | Prevents claim tampering |
| `iat` | Timestamp for validity window | Enables time-based expiration |

**Verification Process:**

```typescript
const verifyKeyBindingPart = (input: KeyBindingExpectation): SdJwtRejection | undefined => {
  const holderKey = jwkToPublicKey(input.holderJwk);
  const keyBinding = parseJwt(input.keyBindingPart);
  if (!(holderKey && keyBinding) || keyBinding.header.typ !== KEY_BINDING_TYP) return 'KEY_BINDING_INVALID';
  if (!verifyJwtSignature(keyBinding, holderKey)) return 'KEY_BINDING_INVALID';
  if (keyBinding.payload.sd_hash !== sha256(input.signedPrefix)) return 'KEY_BINDING_HASH_MISMATCH';
  if (keyBinding.payload.aud !== input.audience) return 'AUDIENCE_MISMATCH';
  if (keyBinding.payload.nonce !== input.nonce) return 'NONCE_MISMATCH';
};
```

The verifier performs these checks:
1. Signature verification using the holder's public key
2. Hash integrity: ensures the disclosures weren't changed after signing
3. Audience match: ensures the presentation is for the correct verifier
4. Nonce match: ensures the presentation uses the issued challenge

### Key-Binding JWT Structure

![Key-Binding JWT Structure](../diagrams/key-binding-jwt-structure.svg)

### How the ZK System Binds a Presentation

The holder signs nothing. The `full` circuit binds the proof to the presentation context instead:

- `challenge` and `verifierId` are public inputs, each used in a constraint, so changing either one breaks verification.
- `issuerKeyHash` is a public output and `gpaThreshold` a public input.
- Holder possession is proven inside the circuit with `Poseidon(holderPrivateKey) === holderPublicKey`.

### Selective Disclosure Protection

The `sd_hash` in the key-binding JWT protects selective disclosure:

```typescript
const prefix = `${[jwt, ...kept].join('~')}~`;
const keyBinding = signJwt(
  { alg: 'EdDSA', typ: KEY_BINDING_TYP },
  { iat: input.issuedAt, aud: input.audience, nonce: input.nonce, sd_hash: sha256(prefix) },
  input.holderPrivateKey,
);
```

The hash covers:
- The issuer JWT (credential structure)
- The selected disclosures (only the claims the holder chose to reveal)
- The separator structure

This prevents an attacker from:
- Adding hidden disclosures after signing
- Removing disclosures after signing
- Swapping disclosure order
- Reordering the presentation structure

### Selective Disclosure Diagram

![Selective Disclosure Protection](../diagrams/selective-disclosure-protection.svg)

**Test Case** (`tests/unit/infrastructure/sd-jwt.test.ts`):

```typescript
it('rejects a presentation whose disclosures were swapped after signing the key binding', () => {
  const [jwt, , keyBinding] = present(['gpa']).split('~');
  const allDisclosures = issue().split('~').slice(1, -1);
  expect(verify(`${jwt}~${allDisclosures[0]}~${keyBinding}`)).toMatchObject({ ok: false });
});
```

## Security Properties

### Binding Guarantees

1. **Nonce binding:** A presentation cannot be replayed with a different nonce
2. **Audience binding:** A presentation cannot be accepted by a different verifier
3. **Disclosure binding:** The set of disclosed claims cannot be altered after signing
4. **Temporal binding:** The `iat` timestamp enables validity window enforcement

### Threat Mitigation

| Threat | Mitigation |
| ------ | ---------- |
| Presentation replay | Nonce binding prevents reuse |
| Cross-verifier leakage | Audience binding limits scope |
| Claim injection after signing | `sd_hash` covers disclosure set |
| Man-in-the-middle tampering | Signature covers full presentation |
| Credential substitution | Hash includes issuer JWT |

## Integration with Replay Protection

Signature binding works in conjunction with challenge-based replay protection:

1. **Verifier issues challenge:** A fresh, single-use nonce
2. **Holder binds presentation:** Signs key-binding JWT with the nonce
3. **Verifier validates:** Checks nonce exists, is unused, not expired, and matches signature

The challenge system (`packages/core/src/domain/verification/challenge.ts`) enforces:
- Single-use (consumed after successful verification)
- Verifier-scoped (cannot be used at another verifier)
- Time-limited (expires after TTL)

The signature binding enforces:
- The presentation uses the exact nonce from the challenge
- The presentation is for the correct verifier (audience)
- The disclosures are immutable after signing

## Error Handling

The SD-JWT implementation defines specific rejection reasons for signature-binding failures:

```typescript
export type SdJwtRejection =
  | 'KEY_BINDING_INVALID'      // Signature verification failed
  | 'KEY_BINDING_HASH_MISMATCH' // Presentation modified after signing
  | 'AUDIENCE_MISMATCH'        // Wrong verifier (aud)
  | 'NONCE_MISMATCH';          // Wrong challenge (nonce)
```

**Pre-check Optimization:**

```typescript
export const peekKeyBinding = (presentation: string): KeyBindingClaims | undefined => {
  const keyBinding = parseJwt(presentation.split('~').at(-1) ?? '');
  const { nonce, aud } = keyBinding?.payload ?? {};
  return typeof nonce === 'string' && typeof aud === 'string' ? { nonce, audience: aud } : undefined;
};
```

Before full cryptographic verification, the verifier can peek at the nonce and audience to perform cheap checks (challenge existence, verifier match) without expensive signature verification.

## Testing

### Unit Tests

**Nonce and audience binding** (`tests/unit/infrastructure/sd-jwt.test.ts`):

```typescript
it('binds the presentation to nonce and audience', () => {
  const presentation = present();
  expect(verify(presentation, 'n-2')).toEqual({ ok: false, error: 'NONCE_MISMATCH' });
  expect(verify(presentation, 'n-1', 'verifier-b')).toEqual({ ok: false, error: 'AUDIENCE_MISMATCH' });
  expect(peekKeyBinding(presentation)).toEqual({ nonce: 'n-1', audience: 'verifier-a' });
});
```

**Disclosure integrity**:

```typescript
it('rejects a presentation whose disclosures were swapped after signing the key binding', () => {
  const [jwt, , keyBinding] = present(['gpa']).split('~');
  const allDisclosures = issue().split('~').slice(1, -1);
  expect(verify(`${jwt}~${allDisclosures[0]}~${keyBinding}`)).toMatchObject({ ok: false });
});
```

### Security Tests

Replay protection tests (`tests/security/replay-protection.test.ts`) verify that signature binding prevents cross-verifier replay:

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

## Cryptographic Details

### Algorithm Choice

**EdDSA (Ed25519), SD-JWT baseline only** (the ZK system uses EdDSA-Poseidon over BabyJubJub for the issuer):

- **Signature size:** 64 bytes
- **Public key size:** 32 bytes
- **Security level:** ~128 bits (equivalent to 3000-bit RSA)
- **Deterministic:** Same message and key always produce same signature
- **Side-channel resistant:** Constant-time operations

### Hash Function

**SHA-256 for `sd_hash`:**

- Chosen for collision resistance
- Fast computation for verification
- Widely available in standard libraries
- Matches JWT standard practices

### JWT Structure

```
HEADER.PAYLOAD.SIGNATURE
```

Header:
```json
{
  "alg": "EdDSA",
  "typ": "kb+jwt"
}
```

Payload:
```json
{
  "iat": 1700000100,
  "aud": "verifier-a",
  "nonce": "n-1",
  "sd_hash": "hash_of_disclosure_set"
}
```

## Comparison: ZK vs SD-JWT

| Aspect | ZK Credential | SD-JWT Baseline |
| ------ | ------------- | --------------- |
| Binding mechanism | Circuit public inputs | Key-binding JWT |
| Holder authentication | Zero-knowledge proof of key preimage | EdDSA signature |
| Disclosure protection | Circuit constraints | Hash over disclosures |
| Privacy | Full (no key revelation) | Reveals holder public key |
| Verification cost | Higher (ZK verification) | Lower (signature verify) |

## References

- **SD-JWT implementation:** `packages/cryptography/src/sd-jwt/sd-jwt.ts`
- **Unit tests:** `tests/unit/infrastructure/sd-jwt.test.ts`
- **Security tests:** `tests/security/replay-protection.test.ts`
- **Challenge system:** `packages/core/src/domain/verification/challenge.ts`
- **Holder key binding:** `docs/architecture/holder-key-binding.md`
- **Replay protection:** `docs/architecture/replay-protection.md`
