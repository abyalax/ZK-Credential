## Prerequisites

### 1. Install Dependencies

Install all project dependencies using PNPM.

```bash
pnpm install
```

### 2. Setup ZK Credentials

Build the zk-SNARK circuits, including compilation, Powers of Tau, Groth16 setup, and verifier generation.

```bash
pnpm setup:zk
```

## Available Commands

### 1. CLI

Run the CLI interface.

```bash
pnpm cli
```

### 2. Type Checking

Run TypeScript type checking without emitting files.

```bash
pnpm typecheck
```

### 3. Build

Build the project using TypeScript.

```bash
pnpm build
```

### 4. Testing

Run tests using Vitest.

```bash
pnpm test
```

Run tests in watch mode.

```bash
pnpm test:watch
```

### 5. Code Quality

Check code using the Biome linter.

```bash
pnpm lint
```

Format source code using Biome.

```bash
pnpm format
```

Run type checking, linting, and tests together.

```bash
pnpm check
```

### 6. ZK-SNARK

Build zk-SNARK circuits, including compilation, Powers of Tau, Groth16 setup, and verifier generation.

```bash
pnpm setup:zk
```

Run the ZK setup process followed by ZK-specific tests.

```bash
pnpm test:zk
```

Run security tests with real Groth16 proofs against all circuit variants.

```bash
pnpm test:security
```

Run P5 attack-scenario experiments and generate structured results (JSON/CSV) in `experiments/results/`.

```bash
pnpm experiment:p5
```

### 7. Blockchain (Hardhat, Local)

Start a local Hardhat node (offline).

```bash
pnpm chain:node
```

Deploy registry and verifier contracts to the local node.

```bash
pnpm chain:deploy
```

Build circuit and contracts, then run contract tests.

```bash
pnpm chain:test
```

### 8. Protocol CLI (P7)

Configuration comes from `.env` (see `.env.example`; `ISSUER_PRIVATE_KEY` is required). State
(credentials, challenges, holder private key, proofs) lives in `.zk-state/` (override with
`ZK_STATE_DIR`). It is gitignored and stored unencrypted: local research use only.

||| Command           | Role           | Flags                                                                            |
||| ----------------- | -------------- | -------------------------------------------------------------------------------- |
||| `help`            | any            | none. Lists the commands                                                         |
||| `keygen`          | holder         | none. Writes `holder.json`, prints only the public key                           |
||| `register-issuer` | registry owner | none. Needs `REGISTRY_OWNER_PRIVATE_KEY`                                         |
||| `issue`           | issuer         | `--student-number --name --degree --graduation-date --gpa [--holder-public-key]` |
||| `challenge`       | verifier       | `--verifier-id [--ttl-ms]`                                                       |
||| `prove`           | holder         | `--credential-id --challenge --verifier-id --threshold [--out]`                  |
||| `verify`          | verifier       | `--proof --verifier-id --threshold`                                              |
||| `issuer-info`     | issuer         | none. Reads the on-chain registry, so the local chain must be running            |
||| `credentials`     | issuer, holder | `[--mine]`. `--mine` keeps credentials bound to the key in `holder.json`         |
||| `challenges`      | verifier       | `[--verifier-id]`. Newest first, status computed at the current time             |
||| `scenarios`       | researcher     | `[--configuration A\|SD\|B1\|B2\|B3\|B4]`. Catalog read, no chain needed          |
||| `run`             | researcher     | `--configuration --scenario`. NDJSON `RunEvent` lines, last line the `RunSummary` |
||| `bench`           | researcher     | passes flags to the P6 harness, e.g. `--runs=30 --no-gas B4`                     |
||| `features`        | any            | `[--assert-core]`. Resolved feature flags with their source; no chain needed     |

`credentials`, `challenges` and `scenarios` only read the file stores or the catalog: they do not start
the container, so they need neither the chain nor snarkjs. Output of every command uses the shared
presenters (`src/interfaces/presenters/`), the same shapes as the HTTP API
([operations.md](../ui/operations.md)). `run` exits `0` when the run completes, whatever the outcome,
and `1` with `Operation failed: SCENARIO_UNKNOWN` or `SCENARIO_NOT_APPLICABLE`.

GPA flags are decimals (`3.75`), never the scaled integer. Exit codes: `0` success, `1` error,
`2` proof rejected by `verify`.

Optional holder-side disclosure control (see [protocol.md](../protocol/protocol.md#cumulative-disclosure-p10)).
It is off unless one variable is set; the state lives in `.zk-state/disclosure.json`.

||| Variable               | Default | Meaning                                                                    |
||| ---------------------- | ------- | -------------------------------------------------------------------------- |
||| `ZK_THRESHOLD_STEP`    | `1`     | `prove` only accepts thresholds that are multiples of this (scaled by 100) |
||| `ZK_MIN_ANONYMITY_SET` | `1`     | smallest GPA range the answers may leave open (scaled by 100)              |

`prove` then also fails with `THRESHOLD_NOT_ON_GRID` or `DISCLOSURE_BUDGET_EXHAUSTED`.

### Feature Flags (P11)

Feature flags control which optional components are enabled. The resolved flags affect which commands are available and how the system behaves. See [feature-flag.md](../architecture/feature-flag.md) for full documentation.

**Configuration.** Flags are resolved from (highest to lowest precedence):
1. `ZK_FEATURES` environment variable (e.g., `auth=on,simulation=off`)
2. Legacy env aliases (`ZK_THRESHOLD_STEP`, `ZK_MIN_ANONYMITY_SET` for `disclosure-control`)
3. `features.config.json` at the repository root
4. Catalog defaults

**Profiles.** Two shortcut tokens:
- `profile:core` - all optional flags off (required for P6 measurements)
- `profile:all` - all flags on

**PowerShell examples:**
```powershell
# Enable auth, disable simulation
$env:ZK_FEATURES = "auth=on,simulation=off"
pnpm cli features

# Use core profile for measurements
$env:ZK_FEATURES = "profile:core"
pnpm cli features --assert-core

# Reset to defaults
Remove-Item Env:ZK_FEATURES
```

**`features` command.** Shows the resolved feature set with source information:
```bash
pnpm cli features                 # JSON output with name, enabled, source, scope, profile
pnpm cli features --assert-core   # Exit 0 if core profile, exit 1 otherwise
```

**Disabled commands.** When a feature is disabled, its commands exit with `FEATURE_DISABLED` and a hint to enable the feature. The `help` command lists enabled commands separately from disabled ones.

### Identity Commands (P13, requires `auth` feature flag)

The following commands are gated by the `auth` feature flag. Enable with `ZK_FEATURES=auth=on` and set
`ZK_JWT_SECRET` (see `.env.example`). The identity database lives in `.zk-state/identity.sqlite`.

||| Command              | Role  | Flags                                          |
||| -------------------- | ----- | ---------------------------------------------- |
||| `auth-secret`        | admin | none. Generate a random JWT secret (32 bytes)  |
||| `auth-migrate`       | admin | none. Apply identity database migrations        |
||| `user-create`        | admin | `--username --role --password`                  |
||| `user-list`          | admin | none. List accounts without password hashes     |
||| `user-set-role`      | admin | `--username --role`                            |
||| `user-disable`       | admin | `--username`                                   |
||| `user-enable`        | admin | `--username`                                   |
||| `user-reset-password` | admin | `--username --password`                       |
||| `session-revoke`     | admin | `--username`                                   |

**Setup:**
```powershell
# Generate JWT secret
$env:ZK_JWT_SECRET = (pnpm cli auth-secret).Split('=')[1]

# Enable auth feature
$env:ZK_FEATURES = "auth=on"

# Run migrations
pnpm cli auth-migrate

# Create first admin user
pnpm cli user-create --username admin --role admin --password "secure-password"
```

### State Management

State in `.zk-state/` must be managed carefully when keys or contracts change:

||| Action                                  | Files to Delete                     | Reason                                                                    |
||| --------------------------------------- | ----------------------------------- | ------------------------------------------------------------------------- |
||| Regenerate holder key (`pnpm cli keygen`) | `.zk-state/credentials.json`       | Old credentials are signed for the old holderPublicKey                    |
||| Regenerate issuer key (change `.env`)    | All files in `.zk-state/`           | All credentials are signed with the old issuer key                         |
||| Deploy new contract (mode http)           | `.zk-state/challenges.json`        | Challenges are bound to the old contract address on blockchain              |

For a clean setup:
```powershell
Remove-Item .zk-state\* -Recurse -Force
pnpm cli keygen
pnpm cli register-issuer  # if using mode http
```

See [walkthrough.md](../ui/walkthrough.md#6-manajemen-state-zk-state) for detailed guidance.

Run the CLI end-to-end test (real proofs, in-process Hardhat):

```bash
pnpm test:e2e
```

Run the full flow CLI script (sequential terminal commands):

```bash
pnpm test:cli-full-flow
```

This script runs all CLI commands sequentially through the terminal:
1. `keygen` - Generate holder key pair
2. `register-issuer` - Register issuer on-chain
3. `issue` - Issue a credential
4. `issuer-info` - Show issuer info
5. `credentials --mine` - List credentials
6. `challenge` - Issue a challenge
7. `challenges` - List challenges
8. `prove` - Generate a proof
9. `verify` - Verify the proof
10. `features` - Show feature flags
11. Replay protection test (verifies the same proof is rejected)
12. Threshold validation test (verifies threshold above GPA is rejected)

**Prerequisites:**
- Local Hardhat node running (`pnpm chain:node` in a separate terminal)
- Contracts deployed (`pnpm chain:deploy`)
- ZK setup complete (`pnpm setup:zk`)
- `.env` configured with issuer private key and contract addresses
