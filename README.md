# ZK-Credential

Privacy-preserving digital diploma verification using zk-SNARKs with issuer signature binding,
holder-key binding, and challenge-based replay protection.

## Requirements

- Node.js >= 22.13.0
- pnpm (version pinned in `packageManager`)
- Tool versions are pinned exactly in `package.json` and `pnpm-lock.yaml`.

Circuits compile with the pnpm-installed `circom2` package. On Windows, setup uses a native
`circom` binary when available because the WASM compiler cannot emit the witness generator there.
The repository TypeScript and Hardhat configuration are checked with `pnpm check`.

## Native circom setup (Windows)

Linux and macOS can skip this: `circom2` alone produces the WASM witness generator there. On
Windows it cannot, so `pnpm setup:zk` needs a native `circom` binary to generate it (background in
[docs/protocol/toolchain.md](docs/protocol/toolchain.md)).

1. Install Rust: run `rustup-init.exe` from [rustup.rs](https://rustup.rs) (or
   `winget install Rustlang.Rustup`), accept the defaults, and accept the MSVC Build Tools prompt if
   it appears. Reopen your terminal afterward so `cargo` is on `PATH`.
2. Build and install circom from source:

   ```bash
   git clone https://github.com/iden3/circom.git
   cd circom
   cargo build --release
   cargo install --path circom
   ```

   This installs the binary to `%USERPROFILE%\.cargo\bin\circom.exe`
   (`$HOME/.cargo/bin/circom` on Linux/macOS). Verify with `circom --version`.

3. Point this repo's setup script at it. `scripts/zk-setup.ts` only checks the `CIRCOM_PATH`
   environment variable or `node_modules/.bin/circom(.exe)` — not `~/.cargo/bin` automatically —
   so set it explicitly:

   ```powershell
   # PowerShell, persists across terminals; reopen the terminal after running this
   setx CIRCOM_PATH "$env:USERPROFILE\.cargo\bin\circom.exe"
   ```

   ```bash
   # bash/zsh; add to ~/.bashrc or ~/.zshrc to persist
   export CIRCOM_PATH="$HOME/.cargo/bin/circom"
   ```

4. Run (or re-run) `pnpm setup:zk`. Compilation now goes through the native binary and produces
   `<variant>_js/<variant>.wasm` alongside the other artifacts.

## Getting started

```bash
pnpm install
pnpm check              # typecheck + lint + fast tests (fakes)
pnpm test:zk            # builds the circuits, then runs circuit and real-proof tests
pnpm test:security      # runs security tests with real Groth16 proofs
pnpm experiment:p5      # runs P5 attack-scenario experiments (generates JSON/CSV results)
pnpm cli help
```

## Quickstart: one end-to-end simulation

Local research setup only: the Hardhat dev key and the trusted setup below are not for real use.

```bash
pnpm install
pnpm setup:zk full && pnpm chain:sync && pnpm chain:build

# Optional: Clean old state for fresh setup (see docs/architecture/state-management)
# Remove-Item .zk-state\* -Recurse -Force

# terminal 1: local chain
pnpm chain:node
# or for background (logs will appear in the terminal where started):
pnpm chain:node:bg

# terminal 2: generate issuer key, deploy, then copy the printed addresses into .env (see .env.example)
pnpm generate:issuer-key                          # generates and prints ISSUER_PRIVATE_KEY
pnpm chain:deploy

pnpm cli keygen                                   # holder key pair (private key stays in .zk-state/)
# Note: Regenerating holder key invalidates existing credentials. See docs/architecture/state-management
pnpm cli register-issuer                          # owner registers the issuer key on-chain
pnpm cli issue --student-number 2210001 --name "Test Student" --degree "S1 Teknik Komputer" --graduation-date 2026-08-01 --gpa 3.75
pnpm cli challenge --verifier-id verifier-a       # prints the challenge value
pnpm cli prove --credential-id <id> --challenge <value> --verifier-id verifier-a --threshold 3.50
pnpm cli verify --proof .zk-state/proofs/<value>.json --verifier-id verifier-a --threshold 3.50
```

`verify` prints `{"accepted": true, ...}` (exit 0). Running it again on the same proof prints
`CHALLENGE_ALREADY_USED` (exit 2). `pnpm cli bench --runs=30 --no-gas` runs the P6 benchmark.
Commands are documented in [docs/command/cli.md](docs/command/cli.md).

## Scripts

| Script                          | Purpose                                                          |
| ------------------------------- | ---------------------------------------------------------------- |
| `pnpm cli <command>`            | Run the CLI                                                      |
| `pnpm generate:issuer-key`      | Generate a new 32-byte hex ISSUER_PRIVATE_KEY                    |
| `pnpm test` / `pnpm test:watch` | Vitest (fast, fakes only)                                        |
| `pnpm setup:zk`                 | Compile circuits, local trusted setup, export keys               |
| `pnpm test:zk`                  | `setup:zk` + tests with real circuits and proofs                 |
| `pnpm test:security`            | `setup:zk` + security tests with real Groth16 proofs             |
| `pnpm experiment:p5`            | `setup:zk` + P5 attack-scenario experiments (generates JSON/CSV) |
| `pnpm experiment:privacy`       | P10 threshold-leakage experiment (pure, seconds, no setup)       |
| `pnpm chain:node`               | Local Hardhat node (offline)                                     |
| `pnpm chain:deploy`             | Deploy registry + verifier contracts to the node                 |
| `pnpm chain:test`               | Build circuit and contracts, run contract tests                  |
| `pnpm test:e2e`                 | Build everything, run the CLI e2e test on in-process Hardhat     |
| `pnpm typecheck`                | `tsc --noEmit`                                                   |
| `pnpm typecheck:contracts`      | Typecheck Hardhat config with isolated tsconfig                  |
| `pnpm lint` / `pnpm format`     | Biome check / check with fixes                                   |
| `pnpm build`                    | Compile `src/` to `dist/`                                        |

## Static analysis (Slither)

Slither analyzes `contracts/src` through a Python environment managed by uv (`pyproject.toml`).

```bash
pnpm slither:setup   # once: installs solc 0.8.24 for Slither
pnpm slither         # writes report/slither-report.json; fails on high-impact findings
```

## On-chain gas

```bash
pnpm experiment:chain-gas --issuers=10
```

Measures the one-time deployment gas of `IssuerRegistry`, `Groth16Verifier` and `CredentialVerifier`, and the gas of each `addIssuer` call, from real receipts on the in-process Hardhat network. Results are saved to `experiments/results/chain-gas-<timestamp>.json`.

## Layout

See [docs/architecture/overview.md](docs/architecture/overview.md). The protocol and encodings are in
[docs/protocol/protocol.md](docs/protocol/protocol.md), toolchain notes in
[docs/protocol/toolchain.md](docs/protocol/toolchain.md), and the plan in [TODO.md](TODO.md).

# Exolot — Local SonarQube Static Analysis

Run SonarQube for IDE's language analyzers locally from the command line using [Exolot](https://pypi.org/project/exolot/).
Exolot enables standalone static analysis without requiring a SonarQube Cloud account or a self-hosted SonarQube Server.
It uses the language server and analyzers distributed with the official SonarQube for IDE VS Code extension.

## Features

- Local static analysis without SonarQube Cloud or Server.
- Detect bugs, code smells, and security-related issues supported by the installed language analyzers.
- Analyze entire repositories, directories, or individual files.
- Support machine-readable JSON output.
- Support Markdown and SARIF reports.
- Git-aware file discovery and `.gitignore` support.
- Configurable rule settings and file exclusions.
- Suitable for local development and CI workflows.

> **Disclaimer:** Exolot is an independent community project. It is not affiliated with or endorsed by SonarSource.

## 1. Prerequisites

| Dependency       | Requirement                                 |
| ---------------- | ------------------------------------------- |
| Operating System | Windows 10/11, Linux, macOS                 |
| Python           | 3.12 or newer                               |
| uv               | Latest recommended                          |
| Node.js          | Required for JavaScript/TypeScript analysis |
| Git              | Required for Git-aware repository scanning  |

Windows x64 users can use the bundled Java runtime distributed with the platform-specific SonarQube for IDE extension.

## 2. Installation

### 2.1. Install uv

If uv is not installed:

```powershell
winget install --id astral-sh.uv -e
```

Verify:

```powershell
uv --version
```

### 2.2. Install Exolot

Install Exolot as a persistent CLI tool:

```powershell
uv tool install --python 3.12 exolot
```

Verify:

```powershell
exolot --help
exolot --version
```

Alternatively, run it without persistent installation:

```powershell
uvx exolot --help
```

### 2.3. Download SonarQube analyzers

Run:

```powershell
exolot install
```

This downloads and extracts the SonarQube for IDE VS Code extension, including its language server, language analyzers, and bundled Java runtime.

The downloaded components are stored in Exolot's cache directory.

Inspect the cache location:

```powershell
exolot cache-dir
```

**Note:** An internet connection is required for the initial download. Subsequent analyses use the locally cached components. Some analyzers, notably C/C++ and C#, may require additional downloads.

## 3. Usage

Run commands from the repository root.

### 3.1. Analyze the entire repository

```powershell
exolot .
```

Exolot discovers files using `git ls-files` when running inside a Git repository. This respects `.gitignore`.

Outside a Git repository, it walks the directory tree.

### 3.2. Analyze specific directories

```powershell
exolot src/
```

Analyze multiple paths:

```powershell
exolot src/ tests/
```

### 3.3. Analyze individual files

```powershell
exolot src/index.ts
```

### 3.4. Enable detailed logging

```powershell
exolot --log-level info .
```

For debugging:

```powershell
exolot --log-level debug .
```

### 3.5. Specify Node.js explicitly

If Node.js cannot be detected automatically:

```powershell
exolot --node (Get-Command node).Source .
```

## 4. Output Formats

Exolot supports several output formats.

### Default output

```powershell
exolot .
```

### JSON

Useful for programmatic processing and integration with other tools.

```powershell
exolot --format json . > exolot-report.json
```

### Markdown

Useful for readable reports and pull request comments.

```powershell
exolot --format markdown . > exolot-report.md
```

### SARIF

Useful for GitHub Code Scanning integration.

```powershell
exolot --format sarif . > exolot-report.sarif
```

### GitHub comment

Generate a report formatted for a pull request comment:

```powershell
exolot --format github-comment .
```

Exolot generates the report but does not publish the comment automatically.

## 5. Configuration

Create `.exolot.toml` in the repository root.

Example:

```toml
# Exolot configuration

# Exclude generated files and dependencies
exclude = [
    "node_modules",
    "dist",
    "build",
    "coverage",
    ".next",
    ".turbo",
    "out",
    "vendor",
    "generated",
    "*.min.js",
    "*.min.css"
]
```

Exclusions are applied in addition to `.gitignore`.

### Configure individual rules

Rules can be configured directly in `.exolot.toml`.

Example:

```toml
[rules]

# Disable a specific rule
"typescript:S1764" = { level = "off" }

# Enable a rule and configure its parameters
"typescript:S107" = {
    level = "on",
    parameters = { max = 5 }
}
```

Alternatively, use a separate JSON rules file:

```powershell
exolot --rules sonarlint-rules.json .
```

## 6. Advanced Analysis

### Analyze only changed lines

Compare against the main branch:

```powershell
exolot --diff-base origin/main .
```

### Analyze only changed files and lines

```powershell
exolot --diff-base origin/main --changed-only .
```

### Analyze specific rules

```powershell
exolot --select typescript:S1764 .
```

Multiple rules:

```powershell
exolot --select typescript:S1764,typescript:S107 .
```

### Display issue statistics

```powershell
exolot --statistics .
```

### Continue execution even when issues exist

```powershell
exolot --exit-zero .
```

This is useful for generating reports without failing an automation step.

## 7. Exit Codes

| Exit Code | Description     |
| --------- | --------------- |
| `0`       | No issues found |
| `1`       | Issues found    |
| `2`       | Analysis error  |

Use these exit codes to integrate Exolot into scripts and CI pipelines.

## 8. Limitations

Exolot uses the SonarQube for IDE language server, not the complete SonarQube Server analysis engine.

Important limitations:

- Not every SonarQube Server rule is available in standalone analysis.
- Advanced server-side analysis, including some injection and taint analysis capabilities, is not equivalent to full SonarQube Server analysis.
- Binary files are skipped.
- Files larger than 2 MiB are skipped.
- C and C++ analysis requires a compilation database (`compile_commands.json`).
- C/C++ and C# analyzers may require additional downloads.
- Each run starts a fresh JVM and loads the analyzers, so even small scans can take approximately 15 seconds.

A successful scan does not necessarily mean every file was analyzed. Always inspect the summary and warnings for files that were skipped or could not be analyzed.

## 9. Recommended Workflow

For normal local development:

```powershell
# Update Exolot when needed
uv tool upgrade exolot

# Analyze the entire repository
exolot --log-level info .

# Generate a JSON report
exolot --format json . > exolot-report.json

# Generate a Markdown report
exolot --format markdown . > exolot-report.md
```

For CI:

```powershell
exolot --format sarif --exit-zero . > exolot.sarif
```

The SARIF report can then be uploaded to GitHub Code Scanning using the appropriate GitHub Actions workflow.

## 10. References

- [Exolot — PyPI](https://pypi.org/project/exolot/)
- [SonarQube for IDE — VS Code Extension](https://github.com/SonarSource/sonarlint-vscode)
- [uv Documentation](https://docs.astral.sh/uv/)
- [SonarQube for IDE Documentation](https://docs.sonarsource.com/sonarqube-for-vs-code/)

---

**Local-first static analysis powered by SonarQube for IDE analyzers.**

### CI Integration

For CI pipelines:

```yaml
- name: Run SonarQube Analysis
  run: ./scripts/sonar-scan.ps1 -Mode Changed -BaseRef origin/main
```

### SonarCloud (Optional)

For remote analysis on SonarCloud.io instead of local Docker:

1. Create a SonarCloud account and project
2. Add credentials to `.env`:

   ```
   SONAR_TOKEN=your_token_here
   SONAR_ORGANIZATION=your_org
   ```
3. Run: `sonar-scanner` (reads from `sonar-project.properties`)
