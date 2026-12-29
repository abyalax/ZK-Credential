# CLI First Feature

Feature architecture for ZK-Credential. 
Status: implemented (phase P12). The current operation list is generated in `docs/ui/operations.md`. 
Related: Feature Flag (P11), Authentication and Authorization (P13).

## 1. Purpose

The use case is the unit of behavior. The CLI is the first and canonical adapter over it; HTTP and the web UI are later, thinner adapters over the same use cases. A UI operation that has no CLI command is a defect.

This follows from decisions already in `docs/architecture/overview.md` ("Modular monolith, CLI-first") and from how the repo is wired today: `HttpServices` is a `Pick<Container, ...>`, so the HTTP server and the CLI already run the same use case factories. This document turns that habit into a rule that can be checked.

Why it matters for the thesis: the CLI is deterministic, scriptable and has no browser or network in the way, so every behavior can be exercised and reproduced from a terminal before any UI exists. It is also the surface the experiments and reproducibility steps (P7) rely on.

## 2. Rules

| #   | Rule                                                                                                                                                                                                     |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| R1  | **Delivery order.** domain → use case → CLI command (with tests) → HTTP route → UI. An HTTP route or UI operation is not merged before its CLI command exists.                                           |
| R2  | **Adapters are thin.** An adapter parses input, calls one use case, renders the result. No business rule, no authorization decision beyond what a guard declares, no orchestration of several use cases. |
| R3  | **One use case, many adapters.** CLI and HTTP call the same factory from the composition root. Behavior cannot differ by adapter.                                                                        |
| R4  | **Same vocabulary.** Error codes, field names and view shapes are shared. A use case `Err` prints the same code on stderr that HTTP puts in the response body.                                           |
| R5  | **Secrets never travel in flags.** Passwords and keys come from a hidden prompt or `--<name>-stdin`, and are never echoed.                                                                               |
| R6  | **Non-interactive by default.** Commands read flags and files, print JSON, and exit. Prompts exist only for secrets.                                                                                     |
| R7  | **Predictable exit codes.** 0 success, 1 failure, 2 proof rejected by `verify` (existing). Each command documents its codes in help.                                                                     |
| R8  | **Flag-aware.** A command that belongs to a feature declares it, and disappears when the feature is off (see section 11).                                                                                 |

The CLI may offer more than the UI (setup, benchmarks, administration). The UI may never offer more than the CLI.

## 3. What counts as an operation

An **operation** is anything that reads or changes application or domain state, or calls a use case. This includes read-only listings (`listCredentials`, `listChallenges`) and streaming runs.

Exempt (presentation only): language toggle, canvas zoom and pan, replay playback controls, tab and route navigation, form draft state, theme. These never reach a use case.

Not operations: `GET /api/docs` (documentation) is listed in the exempt routes of the manifest, section 7.

## 4. Delivery order

```
domain rule  →  use case + port  →  CLI command + test  →  HTTP route + test  →  UI gateway + page
                                      ↑ gate: parity test must pass before the next step
```

A feature branch therefore opens with a CLI pull request (or commit) that can be demonstrated in a terminal, and only then adds the HTTP and UI layers. Reviewers check the CLI part against the Definition of Done in section 10.

## 5. CLI adapter contract

| Topic            | Convention                                                                                                                                                                                                                                                                                          |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Command name     | kebab-case. Plain noun or verb for protocol commands (existing: `keygen`, `register-issuer`, `issue`, `challenge`, `prove`, `verify`, `bench`). Group prefix for a bounded context (`user-create`, `session-revoke`). Listing commands are plural nouns (`credentials`, `challenges`, `scenarios`). |
| Flags            | `--kebab-case`, as `--key=value` or `--key value` (the existing `parseArgs`). Booleans are bare `--flag`.                                                                                                                                                                                           |
| Input of secrets | Hidden prompt, or `--password-stdin` style. Never `--password`.                                                                                                                                                                                                                                     |
| Success output   | One JSON document on stdout, two-space indented (`printJson`). Streaming commands write NDJSON, one object per line. No colors, no progress text on stdout.                                                                                                                                         |
| Diagnostics      | stderr only.                                                                                                                                                                                                                                                                                        |
| Errors           | `CliError` for usage mistakes; a use case `Err` becomes `Operation failed: <CODE>` where `<CODE>` is the same string HTTP returns.                                                                                                                                                                  |
| Exit codes       | 0, 1, and 2 for `verify` rejection. A disabled feature is exit 1 with code `FEATURE_DISABLED`.                                                                                                                                                                                                      |
| Help             | Generated from the command table; lists disabled commands separately with how to enable them.                                                                                                                                                                                                       |

## 6. Shared presenters

Today `interfaces/http/views.ts` maps domain objects to wire shapes and hides what must not leave the process, while some CLI commands print raw domain objects (for example `challenge` prints the `Challenge` itself). That allows the two adapters to drift.

Move the mappers to `interfaces/presenters/` and use them from both adapters. The wire types in `docs/ui/contract.md` (`CredentialView`, `ChallengeView`, ...) stay the single source of truth. Existing commands keep their current keys; new fields are added and none are removed, so `tests/e2e/cli-flow.test.ts` and any scripts keep working.

## 7. Operation manifest and parity matrix

A machine-readable manifest is the single list of operations. Docs and tests are derived from it.

```ts
// apps/server/src/operations.ts
export interface Operation {
  readonly id: string;          // 'credential.issue'
  readonly useCase: string;     // key of the Container, e.g. 'issueCredential'
  readonly cli: string;         // command name
  readonly http?: readonly string[]; // ['POST /api/issuer/credentials']
  readonly feature?: FeatureName; // owning feature flag, if any
}

export const EXEMPT_ROUTES: readonly string[] = ['GET /api/docs', 'GET /api/openapi.json'];
export const OPERATIONS: readonly Operation[] = [ /* rows below */ ];
```

State before P12 (historical; see `docs/ui/operations.md` for the current list):

| Operation id             | Use case           | HTTP                                         | CLI                  | Status    |
| ------------------------ | ------------------ | -------------------------------------------- | -------------------- | --------- |
| `issuer.profile`         | `getIssuerProfile` | `GET /api/issuer`                            | `issuer-info`        | gap       |
| `credential.issue`       | `issueCredential`  | `POST /api/issuer/credentials`               | `issue`              | exists    |
| `credential.list-issued` | `listCredentials`  | `GET /api/issuer/credentials`                | `credentials`        | gap       |
| `credential.list-held`   | `listCredentials`  | `GET /api/holder/credentials`                | `credentials --mine` | gap       |
| `proof.create`           | `generateProof`    | `POST /api/holder/proofs`                    | `prove`              | exists    |
| `challenge.issue`        | `issueChallenge`   | `POST /api/verifier/challenges`              | `challenge`          | exists    |
| `challenge.list`         | `listChallenges`   | `GET /api/verifier/challenges`               | `challenges`         | gap       |
| `verification.run`       | `verifyCredential` | `POST /api/verifier/verifications`           | `verify`             | exists    |
| `scenario.list`          | `listScenarios`    | `GET /api/scenarios`                         | `scenarios`          | gap       |
| `scenario.run`           | `runScenario`      | `POST /api/runs`, `GET /api/runs/:id/events` | `run`                | gap       |
| `features.show`          | `resolveFeatures`  | `GET /api/features`                          | `features`           | new (P11) |

Operations added by the auth feature (login, logout, session, password and user administration) are defined in Authentication and Authorization and follow the same rules. CLI-only commands (`keygen`, `register-issuer`, `bench`) have no HTTP or UI counterpart and are allowed.

The gap rows are the first work of P12. Each existing UI page (issuer, holder, verifier, simulator) is currently only partly reachable from the CLI.

## 8. Enforcement

The rule is only real if a failing test backs it.

| Test               | What it asserts                                                                                                                                                                                                                      |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| T1 route coverage  | Every route registered by `createApp` (read from the Express router stack, with all features on) is in the manifest `http` field or in `EXEMPT_ROUTES`. Message: "HTTP route X has no CLI operation".                                |
| T2 command exists  | Every `cli` name in the manifest is a registered command, with all features on.                                                                                                                                                      |
| T3 use case exists | Every `useCase` is a key of the container.                                                                                                                                                                                           |
| T4 behavior parity | `tests/integration/cli-http-parity.test.ts` runs each operation through `runCli` and through the HTTP app on the same in-memory fakes and compares the presenter output after dropping volatile fields (ids, timestamps, durations). |
| T5 documented      | `docs/cli/command.md` mentions every command in the help text.                                                                                                                                                                       |
| T6 generated table | `docs/ui/operations.md` is generated from the manifest and the check fails when the committed copy differs.                                                                                                                          |

The chain UI → gateway → HTTP route → manifest → CLI is covered end to end: the web gateways call only routes listed in `docs/ui/contract.md`, T1 ties every route to a CLI command.

## 9. Commands for the gaps (P12.2)

| Command       | Flags                                             | Output                                                        | Notes                                                                                                                 |
| ------------- | ------------------------------------------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `issuer-info` | none                                              | `IssuerView`                                                  | Reads the on-chain registry, so it needs the local chain running.                                                     |
| `credentials` | `[--mine]`                                        | `CredentialView[]`                                            | `--mine` filters by the key in `holder.json`, like `GET /api/holder/credentials`.                                     |
| `challenges`  | `[--verifier-id <id>]`                            | `ChallengeView[]`, newest first, status computed from `Clock` | The filter is an input of `makeListChallenges` so CLI and HTTP share it (needed by the auth binding of `verifierId`). |
| `scenarios`   | `[--configuration <id>]`                          | `Scenario[]`                                                  | Pure catalog read.                                                                                                    |
| `run`         | `--configuration <A\|SD\|B1..B4> --scenario <id>` | NDJSON `RunEvent` lines, last line the `RunSummary`           | Exit 0 when the run completes, whatever the outcome; 1 for `SCENARIO_UNKNOWN` or `SCENARIO_NOT_APPLICABLE`.           |
| `features`    | `[--assert-core]`                                 | resolved feature set                                          | Defined in Feature Flag.                                                                                              |

Read-only commands (`credentials`, `challenges`, `scenarios`) do not need the chain or snarkjs. They should use a light read slice (file stores only) instead of `createContainer`, which starts snarkjs worker threads and a chain client. This also keeps the CLI fast.

## 10. Definition of Done for a feature or operation

- [ ] Use case exists with a `Result` error type and tests against in-memory ports
- [ ] CLI command exists, follows section 5, has a test through `runCli`
- [ ] Operation is in the manifest; T1 to T3 pass
- [ ] Output uses the shared presenter; documented in `docs/cli/command.md`
- [ ] Secrets are not accepted as flags and never printed
- [ ] If the feature has a flag, the command is tagged and the disabled path is tested
- [ ] Only then: HTTP route, gateway, UI, and the parity test T4 for the new operation

## 11. Interaction with other features

**Feature flags.** `Command` gains an optional `feature` field. `runCli` builds its command table from the resolved `FeatureSet`. A known but disabled command exits 1 with `FEATURE_DISABLED: <feature>` and a hint (`ZK_FEATURES=<feature>=on` or `features.config.json`), instead of the generic "Unknown command".

**Authentication.** The CLI is a trusted operator channel and has no login. Anyone who can run it already has access to `.env` and `.zk-state/`. The auth feature adds identity-management commands but never gates the protocol commands. HTTP is the only authenticated surface.

**Measurements.** Benchmarks and experiments do not go through the CLI, HTTP or the container (see Feature Flag, section 9). The `bench` command only spawns the harness in fresh child processes.

## 12. Rollout (P12)

Independent of P11 and can run in parallel; P13 (auth) depends on the Definition of Done above.

**P12.1 Presenters and manifest**

- [x] Move `http/views.ts` to `interfaces/presenters/`, used by CLI and HTTP
- [x] Add `operations.ts` with the existing operations; tests T2 and T3 (`features.show` and the `feature` field wait for P11.3)

**P12.2 Missing commands**

- [x] `issuer-info`, `credentials`, `challenges` (with `verifierId` filter in `makeListChallenges`), `scenarios`, `run` (NDJSON)
- [x] Light read slice for read-only commands

**P12.3 Parity tests**

- [x] T1 route coverage, T4 behavior parity, T5 documented commands; fix whatever they find

**P12.4 Documentation**

- [x] List every command in `docs/cli/command.md`; generate `docs/ui/operations.md` (T6); add a CLI column to the table in `docs/ui/contract.md`
- [x] Add the CLI-first rule and the Definition of Done to `docs/architecture/overview.md` conventions

## 13. Risks and non-goals

- **Manifest drift.** Mitigated by T1: a new route without a manifest entry fails the build.
- **Output changes break scripts.** Additive changes only; keys are not removed or renamed.
- **Streaming differences.** HTTP uses SSE, the CLI uses NDJSON. Both carry the same `RunEvent` objects.
- **Non-goals.** No interactive TUI, no replacement of the UI, no session concept in the CLI.
