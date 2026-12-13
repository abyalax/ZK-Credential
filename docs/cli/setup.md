# Setup

Local research setup only: the Hardhat dev key and the trusted setup below are not for real use.

```Shell
pnpm install
pnpm setup:zk full && pnpm chain:sync && pnpm chain:build

# Optional: Clean old state for fresh setup (see docs/architecture/state-management)
Remove-Item .zk-state\* -Recurse -Force

# terminal 1: local chain
pnpm chain:node
# or for background (logs will appear in the terminal where started):
pnpm chain:node:bg

# terminal 2: generate issuer key, deploy, then copy the printed addresses into .env (see .env.example)
pnpm generate:issuer-key                          # generates and prints ISSUER_PRIVATE_KEY

# Deploy IssuerRegistry, Groth16Verifier dan CredentialVerifier to chain hardhat node (just like create space on blockchain)
# Run once
pnpm chain:deploy

# holder key pair (private key stays in .zk-state/)
pnpm cli keygen

# Note: Regenerating holder key invalidates existing credentials. See docs/architecture/state-management

# Register issuer that already deployed on contract IssuerRegistry (Need an REGISTRY_OWNER_PRIVATE_KEY for sign transaction)
# Can multi run for multiple users issuer 
# Every issuer have their ISSUER_ID, ISSUER_NAME, ISSUER_PRIVATE_KEY.
# So change those cred on env if want register new issuer  
pnpm cli register-issuer                          # owner registers the issuer key on-chain

# Setup Database & Authentication (Optional - requires auth feature flag)

# Generate JWT secret (32 bytes)
pnpm cli auth-secret

# Set environment variables
pnpm env:set ZK_JWT_SECRET=<generated_secret> ZK_FEATURES=auth=on

# Run database migrations (creates .zk-state/identity.sqlite)
pnpm cli auth-migrate

# Create users with different roles
pnpm cli user-create --username admin --role admin --password "admin_password_123"
pnpm cli user-create --username issuer --role issuer --password "issuer_password_123"
pnpm cli user-create --username holder --role holder --password "holder_password_123"
pnpm cli user-create --username verifier --role verifier --password "verifier_password_123"

# List all users
pnpm cli user-list

# Note: For HTTP server authentication, start the server and login via /api/auth/login endpoint
# terminal 3: HTTP server (optional, for serve API)
pnpm serve
# terminal 4: HTTP client (optional, for web UI)
pnpm client
```

## Example Scenario: Full Credential Flow

After completing the setup above, follow this complete flow:

### 1. Generate Holder Key Pair
```powershell
pnpm cli keygen
```

### 2. Register Issuer On-Chain
```powershell
pnpm cli register-issuer
```

### 3. Issue a Credential
```powershell
pnpm cli issue `
  --student-number "2210001" `
  --name "John Doe" `
  --degree "S1 Teknik Komputer" `
  --graduation-date "2026-08-01" `
  --gpa "3.75"
```
Save the `credentialId` from the output.

### 4. List Credentials
```powershell
pnpm cli credentials --mine
```

### 5. Issue a Challenge
```powershell
pnpm cli challenge --verifier-id "university-admissions"
```
Save the `value` (challenge) from the output.

### 6. Generate a Proof
```powershell
pnpm cli prove `
  --credential-id <credential_id_from_step_3> `
  --challenge <challenge_value_from_step_5> `
  --verifier-id "university-admissions" `
  --threshold "3.50"
```
Save the `proofFile` path from the output.

### 7. Verify the Proof
```powershell
pnpm cli verify `
  --proof <proof_file_from_step_6> `
  --verifier-id "university-admissions" `
  --threshold "3.50"
```

### 8. Test Replay Protection (should fail)
```powershell
# Re-running the same verify command should be rejected
pnpm cli verify `
  --proof <proof_file_from_step_6> `
  --verifier-id "university-admissions" `
  --threshold "3.50"
# Expected: exit code 2 (REPLAY_DETECTED)
```

### 9. Test Threshold Validation (should fail)
```powershell
# Try to prove with a threshold higher than actual GPA
pnpm cli challenge --verifier-id "university-admissions"
# Save the new challenge value

pnpm cli prove `
  --credential-id <credential_id_from_step_3> `
  --challenge <new_challenge_value> `
  --verifier-id "university-admissions" `
  --threshold "3.90"
# Expected: exit code 1 (GPA below threshold)
```

## Database Management Commands

```powershell
# List all users
pnpm cli db-users

# List all refresh tokens
pnpm cli db-refresh-tokens

# List all login attempts
pnpm cli db-login-attempts

# List all tables
pnpm cli db-tables

# Show table schema
pnpm cli db-schema --table users

# Delete a user
pnpm cli db-delete-user --id <user_id>

# Delete a refresh token
pnpm cli db-delete-refresh-token --id <token_id>

# Delete a login attempt
pnpm cli db-delete-login-attempt --key <attempt_key>
```

## User Management Commands

```powershell
# Change user role
pnpm cli user-set-role --username holder --role issuer

# Disable a user
pnpm cli user-disable --username holder

# Enable a user
pnpm cli user-enable --username holder

# Reset user password
pnpm cli user-reset-password --username holder --password "new_password_123"

# Revoke all sessions for a user
pnpm cli session-revoke --username holder
```

## Quick Full Flow Test

For automated testing of the complete flow:
```powershell
# Manual version (requires chain node already running)
pnpm test:cli-full-flow

# Automated version (handles setup and cleanup)
pnpm test:cli-full-flow:auto
```

## Cleanup

```powershell
# Stop the background chain node
pnpm chain:node:stop

# Optional: Clean all state (credentials, challenges, proofs, database)
Remove-Item .zk-state\* -Recurse -Force
```