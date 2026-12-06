# Holder Key Binding

> **Security Feature:** Credential possession enforcement
> **Implementation:** ZK circuit (primary), SD-JWT baseline (comparison)
> **Status:** Implemented

## Overview

Holder key binding ensures that only the legitimate holder of a credential can present it. This is achieved by embedding the holder's public key in the credential during issuance and requiring proof of knowledge of the corresponding private key during presentation.

## Purpose

Holder key binding addresses the following security requirements:

1. **Possession proof:** Prevents unauthorized parties from presenting a credential they do not own
2. **Credential ownership:** Binds a credential to a specific holder identity
3. **Presentation control:** Ensures that only the key holder can authorize credential disclosure

## Key Binding Flow

```mermaid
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

## Implementation

### ZK Credential Implementation

In the zero-knowledge credential system, holder key binding is enforced inside the Circom circuit:

**Domain Model** (`src/domain/holder/holder.ts`):

```typescript
export type HolderPublicKey = Brand<string, 'HolderPublicKey'>;
export type HolderPrivateKey = Brand<string, 'HolderPrivateKey'>;

export interface HolderKeys {
  readonly publicKey: HolderPublicKey;
  readonly privateKey: HolderPrivateKey;
}
```

The binding mechanism:

1. **Issuance:** The issuer embeds the holder's public key in the credential structure
2. **Presentation:** The prover must demonstrate knowledge of the private key within the zero-knowledge proof
3. **Verification:** The circuit enforces that the public key in the credential matches the private key used in the proof

The domain layer only models the key material types. The actual cryptographic enforcement happens inside the circuit, following the architecture principle that cryptographic operations belong in the infrastructure layer.

### SD-JWT Baseline Implementation

The SD-JWT baseline provides a non-ZKP comparison for holder key binding:

**Issuance** (`src/infrastructure/sd-jwt/sd-jwt.ts`):

```typescript
export const issueSdJwt = (input: IssueSdJwtInput): string => {
  const payload = {
    iss: input.issuer,
    iat: input.issuedAt,
    vct: 'AcademicDiploma',
    _sd_alg: SD_ALG,
    _sd: disclosures.map(sha256).sort((a, b) => a.localeCompare(b)),
    cnf: { jwk: publicKeyToJwk(input.holderPublicKey) }, // Holder key binding
  };
  const jwt = signJwt({ alg: 'EdDSA', typ: ISSUER_JWT_TYP }, payload, input.issuerPrivateKey);
  return `${[jwt, ...disclosures].join('~')}~`;
};
```

The `cnf` (confirmation) claim contains the holder's public key in JWK format.

**Presentation with Key Binding**:

```typescript
export const presentSdJwt = (input: PresentSdJwtInput): string => {
  const kept = rest.filter((part) => part !== '' && wanted.has(disclosureName(part) ?? ''));
  const prefix = `${[jwt, ...kept].join('~')}~`;
  const keyBinding = signJwt(
    { alg: 'EdDSA', typ: KEY_BINDING_TYP },
    { iat: input.issuedAt, aud: input.audience, nonce: input.nonce, sd_hash: sha256(prefix) },
    input.holderPrivateKey,
  );
  return `${prefix}${keyBinding}`;
};
```

The holder signs a key-binding JWT over the presentation using their private key.

**Verification**:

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

The verifier:
1. Extracts the holder's public key from the `cnf` claim
2. Verifies the key-binding JWT signature using that public key
3. Ensures the signed hash matches the actual presentation
4. Validates nonce and audience binding

### SD-JWT Structure

```mermaid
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

    style D3 fill:#f9f,stroke:#333,stroke-width:2px
    style E1 fill:#bbf,stroke:#333,stroke-width:2px
```

## Security Properties

### Cryptographic Guarantees

- **Unforgeability:** Without the private key, an attacker cannot create a valid key-binding signature
- **Binding integrity:** The key-binding JWT hashes the entire presentation, preventing modification after signing
- **Non-repudiation:** The holder's signature proves they authorized the specific disclosure

### Threat Mitigation

| Threat                 | Mitigation                            |
| ---------------------- | ------------------------------------- |
| Credential theft       | Attacker cannot present without key   |
| Unpresented disclosure | Key binding prevents unauthorized use |
| Man-in-the-middle      | Signature covers full presentation    |
| Key substitution       | Public key embedded in credential     |

## Key Management

### Generation

```typescript
export const generateSdJwtKeyPair = (): SdJwtKeyPair => generateKeyPairSync('ed25519');
```

Holder keys are Ed25519 key pairs, chosen for:
- Strong security (equivalent to ~3000-bit RSA)
- Compact signatures (64 bytes)
- Deterministic signature verification
- Resistance to side-channel attacks

### Storage

**Current implementation:** Server-side keyring in `infrastructure/key-management/`

**Limitation:** In a real SSI deployment, holder keys should reside in the holder's wallet, not on a server. HTTP authentication (see `authentication.md`) protects access to server-held keys but does not change the threat model.

**Future enhancement:** Multi-user support would require per-user key files (`HolderKeyring.forUser(userId)`).

## Testing

### Unit Tests

The SD-JWT implementation includes comprehensive key-binding tests in `tests/unit/infrastructure/sd-jwt.test.ts`:

```typescript
it('rejects a presenter without the holder key', () => {
  const attacker = generateSdJwtKeyPair();
  const presentation = presentSdJwt({
    sdJwt: issue(),
    disclose: ['gpa'],
    holderPrivateKey: attacker.privateKey, // Wrong key
    nonce: 'n-1',
    audience: 'verifier-a',
    issuedAt: 2,
  });
  expect(verify(presentation)).toEqual({ ok: false, error: 'KEY_BINDING_INVALID' });
});
```

### Security Tests

Replay protection tests in `tests/security/replay-protection.test.ts` verify that key binding works in conjunction with challenge-based nonce binding.

## Error Handling

The SD-JWT implementation defines specific rejection reasons for key-binding failures:

```typescript
export type SdJwtRejection =
  | 'KEY_BINDING_MISSING'      // No key-binding JWT present
  | 'KEY_BINDING_INVALID'      // Signature verification failed
  | 'KEY_BINDING_HASH_MISMATCH' // Presentation modified after signing
  | 'AUDIENCE_MISMATCH'        // Wrong verifier
  | 'NONCE_MISMATCH';          // Wrong challenge
```

## Integration Points

### Issuer Flow

1. Holder generates or provides public key
2. Issuer embeds key in credential during issuance
3. Credential is stored with holder key reference

### Holder Flow

1. Holder receives credential with embedded public key
2. Holder uses private key to sign presentations
3. Private key never leaves holder's environment

### Verifier Flow

1. Verifier extracts holder public key from credential
2. Verifier validates key-binding signature
3. Verifier accepts only validly-bound presentations

## References

- **Domain model:** `src/domain/holder/holder.ts`
- **SD-JWT implementation:** `src/infrastructure/sd-jwt/sd-jwt.ts`
- **Unit tests:** `tests/unit/infrastructure/sd-jwt.test.ts`
- **Architecture overview:** `docs/architecture/overview.md` (line 53-54)
- **Authentication docs:** `docs/architecture/authentication.md` (line 752)
