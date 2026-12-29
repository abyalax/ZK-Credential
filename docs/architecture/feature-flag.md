# Feature Flags

Feature flag architecture for ZK-Credential. Status: implemented (phase P11); this is the design it followed, see [feature-flags.md](../features/feature-flags.md) for usage. Related: CLI First (P12), Authentication and Authorization (P13). Updated: December 5, 2026. Target file in the repository: `docs/architecture/feature-flag.md`.

## 1. Goals and scope

A single global configuration determines which features are enabled. The HTTP server, CLI, and web client read the same configuration, so enabling or disabling a feature does not require code changes.

Two concrete needs in this repository are not yet addressed:

1. **Computation-only measurements.** Research claims (P5, P6) measure only cryptographic operations: issuer signatures, `prove`, `verify`, constraint count, proof size, memory, and gas. Other features, especially HTTP authentication (P13), must not add overhead or confounding variables to these measurements. The test scope is explicitly defined and auditable (Section 9).
2. **Feature-aware CLI-first.** Rule R8 in `cli-first.md` requires commands belonging to a feature to disappear when that feature is disabled. This requires a single source of truth for enabled features.

Not goals:

- This is not a replacement for experiment configurations A, SD, B1 through B4. Those are research variables that change the protocol and remain in `experiments/configurations/`. Feature flags never change protocol semantics.
- No hot reload: flag changes take effect after the process is restarted.
- No per-user or percentage-based rollout, no remote flag service, and no dependency graph between flags in v1.

## 2. Design decisions

| Area            | Decision                                                                                              | Rationale                                                                                                 |
| --------------- | ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Flag type       | Boolean toggle per feature; optional params only for `disclosure-control`                             | Sufficient for this repository's needs; no nested branching                                               |
| Gating location | Adapter wiring only: composition root, CLI command table, HTTP router, UI navigation                  | The domain and core use cases do not read flags, so the computation path does not depend on configuration |
| Meaning of off  | The component is **absent** (not created or mounted), rather than mounted and then skipped            | Zero per-request cost and zero initialization when disabled                                               |
| Resolution      | Once per process; the result is immutable                                                             | Deterministic; no flag evaluation on the hot path                                                         |
| Source          | `features.config.json` at the root, overridden by `ZK_FEATURES` env                                   | One global file, one per-process override                                                                 |
| Client          | `http` mode reads `GET /api/features`; `mock` and `replay` modes use build defaults                   | The server remains the source of truth; the client is for UX only                                         |
| Authority       | The server makes the decision; client-side flags do not protect anything                              | Consistent with the role-map principle in the auth document                                               |
| Failure         | Fail fast at startup for unknown names, invalid values, or missing prerequisites for enabled features | Consistent with the existing `loadConfig`                                                                 |
| `auth` default  | Off until P13.6 is complete, then reconsidered                                                        | HTTP is currently loopback-only without auth; existing behavior remains unchanged                         |

## 3. Flag catalog

| Flag                 | Default | Scope          | What it gates                                                                                                                                                                       |
| -------------------- | ------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `auth`               | off     | server, client | Identity container, `/api/auth/*`, `authenticate` middleware, `csrfGuard`, `requirePermission`, `auth-secret`, `auth-migrate`, `user-*`, and `session-revoke` commands, `LoginPage` |
| `simulation`         | on      | server, client | `runScenario` and `RunRegistry` on the server, `/api/scenarios`, `/api/runs`, SSE, `scenarios` and `run` commands, Simulator page                                                   |
| `manual-flow`        | on      | server, client | `/api/issuer`, `/api/holder`, `/api/verifier` and the Issuer, Holder, and Verifier pages                                                                                            |
| `disclosure-control` | off     | server         | Wiring `DisclosureControl` (policy and ledger) into `generateProof`; params `thresholdStep` and `minAnonymitySet`                                                                   |
| `api-docs`           | on      | server         | `GET /api/docs` and `GET /api/openapi.json`; Scalar bundle is loaded lazily                                                                                                         |

**Not flags** (always available): domain, all protocol use cases, `ProofEngine`, circuit variants, `keygen`, `register-issuer`, `issue`, `challenge`, `prove`, `verify`, `bench`, and `features` commands, and experiment configurations.

`disclosure-control` is the only flag that changes the dependency set of a core use case (`makeGenerateProof` already accepts optional `disclosure`). The decision remains in the composition root; the use case does not check the flag. Currently, this feature is enabled through `ZK_THRESHOLD_STEP` and `ZK_MIN_ANONYMITY_SET` in `loadDisclosurePolicy`; the flag consolidates these settings (see the aliases in Section 5).

## 4. Model and resolution

The model lives in `packages/core/src/domain/feature/` and is pure (no packages, no Node built-ins), so `boundaries.test.ts` remains green.

```ts
// domain/feature/feature-name.ts
export const FEATURES = [
  'auth', 'simulation', 'manual-flow', 'disclosure-control', 'api-docs',
] as const;
export type FeatureName = (typeof FEATURES)[number];

export interface FeatureDefinition {
  readonly name: FeatureName;
  readonly default: boolean;
  readonly scope: 'server' | 'client' | 'both';
  readonly description: string;
}

// domain/feature/feature-set.ts
export type FeatureSource = 'default' | 'file' | 'legacy-env' | 'env';
export interface FeatureState {
  readonly enabled: boolean;
  readonly source: FeatureSource;
}
export type FeatureSet = Readonly<Record<FeatureName, FeatureState>>;

export const isEnabled = (set: FeatureSet, name: FeatureName): boolean => set[name].enabled;
export const coreProfile = (): FeatureSet => /* all optional flags off */;
export const allOn = (): FeatureSet => /* all on; for tests T1 and T2 */;

// domain/feature/resolve.ts
export type FeatureError = 'UNKNOWN_FEATURE' | 'INVALID_VALUE' | 'UNSUPPORTED_VERSION';
export const resolveFeatureSet = (
  layers: FeatureLayers,
): Result<FeatureSet, FeatureError> => /* pure */;
```

**Precedence** (rightmost wins): catalog defaults, `features.config.json`, legacy env aliases, `ZK_FEATURES`. Each flag carries a `source`, so `pnpm cli features` can explain where its value came from.

File and env reading are outside the domain: `packages/database/src/features/read-feature-config.ts` reads and validates JSON; `apps/server/src/composition/features.ts` calls `loadFeatures(env)`. This follows the same pattern as `loadConfig` and `loadDisclosurePolicy`.

`ContainerOverrides` receives `features?: FeatureSet`. If omitted, the container uses catalog defaults, **not** env values, so tests do not depend on the machine's environment. Entry points (`cli/main.ts`, `http/main.ts`) call `loadFeatures(process.env)` and pass the result onward.

The `makeResolveFeatures({ features })` use case returns a `FeatureSetView` for `features.show` in the operations manifest (CLI `features`, HTTP `GET /api/features`).

## 5. Configuration

`features.config.json` at the repository root, committed as the application default:

```json
{
  "version": 1,
  "features": {
    "auth": { "enabled": false },
    "simulation": { "enabled": true },
    "manual-flow": { "enabled": true },
    "api-docs": { "enabled": true },
    "disclosure-control": {
      "enabled": false,
      "params": { "thresholdStep": 25, "minAnonymitySet": 50 }
    }
  }
}
```

A missing file means catalog defaults. A corrupted file, unsupported version, or unknown name causes a `TypeError` at startup.

| Variable                                    | Purpose                                                                                                                                                                                 |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ZK_FEATURES`                               | Per-process override: `auth=on,simulation=off`. Values: `on`, `off`, `true`, `false`, `1`, `0`. The `profile:core` token disables all optional flags; `profile:all` enables all of them |
| `ZK_FEATURES_FILE`                          | Points to another configuration file (default: `features.config.json`)                                                                                                                  |
| `VITE_FEATURES`                             | Same syntax; read by the client only in `mock` and `replay` modes                                                                                                                       |
| `ZK_THRESHOLD_STEP`, `ZK_MIN_ANONYMITY_SET` | Legacy aliases: if set and `ZK_FEATURES` does not mention `disclosure-control`, that flag is enabled with params from the env variables, accompanied by a deprecation warning on stderr |

`.env` is already loaded through `process.loadEnvFile` in `cli/main.ts` and `http/main.ts`, so `ZK_FEATURES` can be placed there.

PowerShell examples:

```powershell
$env:ZK_FEATURES = "auth=on,simulation=off"
pnpm cli features

$env:ZK_FEATURES = "profile:core"
pnpm cli features --assert-core

Remove-Item Env:ZK_FEATURES
```

**Enabled-feature prerequisites** are validated only when that feature is enabled. If `auth` is enabled without `ZK_JWT_SECRET` (at least 32 bytes), startup fails; when `auth` is disabled, that variable is not read at all.

## 6. Server

Server gating occurs in two places: the composition root and `createApp`.

**Composition root.** `createContainer` creates the identity container only when `auth` is enabled, and injects `disclosure` into `makeGenerateProof` only when `disclosure-control` is enabled. Other use cases remain unchanged. `Container` still contains all use cases because the CLI uses them; what is gated is the adapter that exposes them.

**HTTP.** `createApp({ services, features })` mounts routers according to each flag:

```ts
const api = Router();
api.use(featuresRoutes(services));                 // public, always available
api.use(gate(features, 'api-docs', docsRoutes));   // loaded lazily
// P13 (only when auth is enabled): authPublicRoutes, csrfGuard, authenticate
api.use(gate(features, 'manual-flow', () => [
  issuerRoutes(services), holderRoutes(services), verifierRoutes(services),
]));
api.use(gate(features, 'simulation', () => runRoutes(services, runs)));
```

`gate` mounts the actual router when the flag is enabled. When disabled, it mounts a stub router for that feature's prefix (the prefix list is kept in a single `FEATURE_ROUTES` table), which responds with `404 { "error": "FEATURE_DISABLED", "feature": "simulation" }`. The stub is mounted **after** `authenticate`, so anonymous clients still receive 401 and cannot infer which feature is disabled. Core routes do not pass through any stub.

`GET /api/features` is placed before `authenticate` because the client needs its response before login. It contains only `name` and `enabled`, without params or `source`:

```json
{ "features": [
  { "name": "auth", "enabled": true },
  { "name": "simulation", "enabled": false }
] }
```

`404 FEATURE_DISABLED` is an HTTP-layer error, like 401, 403, and 429 in the auth document. Protocol results remain HTTP 200 with a `Result` envelope. Amendment to principle 1 in `docs/ui/contract.md` is handled in P11.7 alongside the auth amendment.

The server prints the enabled features at startup (one line, like the existing gas-reference banner) so the effective configuration is always visible in the logs.

## 7. CLI

`Command` receives an optional `feature` field. `CliContext` carries `features`, and `runCli` builds the command table from it:

```ts
export interface Command {
  readonly name: string;
  readonly description: string;
  readonly feature?: FeatureName;   // omitted = core command
  readonly run: (args: ParsedArgs, context: CliContext, io: CliIo) => Promise<number>;
}
```

| Situation                               | Behavior                                                                                                              |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Core command                            | Always available                                                                                                      |
| Command belonging to an enabled feature | Available                                                                                                             |
| Command belonging to a disabled feature | Exit 1, stderr: `FEATURE_DISABLED: simulation` and hint: `set ZK_FEATURES=simulation=on or edit features.config.json` |
| Unknown command                         | Remains `Unknown command` (exit 1); it must not be exposed as a disabled feature                                      |
| `help`                                  | Lists enabled commands, followed by a separate section for disabled commands and instructions for enabling them       |

New `features` command (core, without a flag):

```text
pnpm cli features                 # JSON: name, enabled, source, scope, profile
pnpm cli features --assert-core   # exit 0 if all optional flags are off
                                  # exit 1 and MEASUREMENT_PROFILE_VIOLATION otherwise
```

Exit codes remain 0, 1, and 2 (`verify` rejection), in accordance with rule R7. The CLI is never gated by authentication; the `auth` flag only controls identity-management commands.

## 8. Client (web)

The client follows the existing architecture: ports in `application/ports`, adapters in `infrastructure`, state in Jotai, and adapter selection only in the `main.tsx` composition root.

```ts
// apps/web/src/application/ports/gateways.ts
export interface FeatureGateway {
  features(): Promise<readonly FeatureView[]>;   // { name, enabled }
}
```

| Mode     | Flag source                                                     |
| -------- | --------------------------------------------------------------- |
| `http`   | `GET /api/features` (the server is the source of truth)         |
| `mock`   | Copy of the web catalog defaults, overridden by `VITE_FEATURES` |
| `replay` | Same as `mock`; role pages remain hidden as they are now        |

The effective flag on the client is the feature flag combined with the mode's capabilities. For example: `manual-flow` may be enabled, but `replay` mode still hides role pages because there is no server.

- `main.tsx` loads flags before the first render and stores them in `featuresAtom`. If `GET /api/features` fails in `http` mode, show `StartupError` (fail fast, as with `bootstrapContainer`).
- `useFeature(name)` and the `<Feature name='simulation'>` component provide gating in JSX.
- `Nav` displays only routes for enabled features. `routeAtom` rejects hashes pointing to disabled routes and falls back to the first enabled route.
- Bootstrap order when `auth` is enabled: `features`, then `me` (P13.6). `LoginPage` exists only when `features.auth` is enabled and the mode is `http`.

`apps/web/` must not import from `src/`, so the catalog is copied to `apps/web/src/domain/features.ts`. A synchronization test prevents drift, following the existing `simulation-catalog-sync.test.ts` pattern. Client-side flags are UX only: no security decision depends on them.

## 9. Measurement isolation (computation only)

This section answers the scope question: tests that measure computation must not include auth overhead or other features.

**Measured scope.** Issuer signatures, proof generation, proof verification, constraint count, proof size, memory, and gas. **Out of scope:** CLI parsing, container, file store, disclosure ledger, HTTP, SSE, authentication.

**Current state.** The P6 harness is already structurally isolated: `worker.ts` uses `createRunner`, which calls `ProofEngine` and the signer directly, with one child process per configuration and no container, CLI, or HTTP. What is missing is enforcement: no test currently preserves this condition, and result files do not record which features were enabled.

**Three test levels.**

| Level   | Path                                         | Allowed overhead                                                     | Used for                                     |
| ------- | -------------------------------------------- | -------------------------------------------------------------------- | -------------------------------------------- |
| M0 Core | Harness directly to `ProofEngine` and signer | None; core profile required                                          | Research claims RQ4 and RQ5 (P6)             |
| M1 CLI  | `runCli` and container                       | CLI parsing, file store, chain client; enabled features are recorded | End-to-end command latency (optional)        |
| M2 HTTP | `createApp`                                  | Middleware; `auth` on or off is recorded explicitly                  | API latency (optional, not a research claim) |

Only M0 serves as research evidence. If M1 and M2 are run, they must specify their feature profile.

**Three guarantees.**

- **G1, no flags in the core path.** `tests/unit/architecture/no-flags-in-core.test.ts` ensures that use cases, ports, `proof-system/`, `cryptography/`, and `chain/` do not import `feature`. Flags exist only in wiring.
- **G2, the harness does not go through adapters.** `tests/unit/architecture/measurement-isolation.test.ts` ensures that `experiments/benchmarks/` and `experiments/configurations/` do not import `interfaces/`, identity modules, `express`, `jose`, or `node:sqlite`. The only permitted exceptions are `domain/feature` and `infrastructure/features`, which are used for G3.
- **G3, results are auditable.** Before warm-up (outside the measured loop), `worker.ts` calls `assertCoreProfile`. If any optional flag is enabled, the process stops with `MEASUREMENT_PROFILE_VIOLATION`. `describeEnvironment()` adds `features` (profile and list of enabled flags) to the result file. `analyze.ts` rejects comparisons between two files with different profiles unless `--cross-profile` is provided.

**`bench` command.** `runBench` in `cli/main.ts` passes `ZK_FEATURES=profile:core` and an empty `ZK_FEATURES_FILE` to the child process, so an operator who enables `auth` in their configuration does not accidentally contaminate measurements.

**Optional control experiment.** Run P6 twice on an idle machine: with the core profile and with `profile:all` (using `--allow-features`; results are marked `custom`). Since flags do not touch the core path, the difference in medians should not be significant according to the Mann–Whitney test with the existing Holm correction in `significance.ts`. This provides empirical evidence that flags add no overhead and is recorded in `threats-to-validity.md`.

**Thesis claim wording.** P5 and P6 results are produced using the core profile, and each result file records its enabled features; authentication is not evaluated, consistent with limitation number 2 in `authentication.md`.

## 10. Testing strategy

| Suite               | Feature set         | Tests                                                                                                      |
| ------------------- | ------------------- | ---------------------------------------------------------------------------------------------------------- |
| Domain unit         | Table-driven        | Precedence, `ZK_FEATURES` syntax, unknown names, `profile:core` and `profile:all`, legacy aliases          |
| CLI unit (`runCli`) | Per case            | Enabled and disabled commands (exit 1 and hint), `help`, `features --assert-core`                          |
| HTTP unit           | Flag x route matrix | Enabled behaves as it does today; disabled responds with 404 `FEATURE_DISABLED`; `/api/features` is public |
| Web unit            | Per mode            | Nav, `routeAtom`, `useFeature`, flag source per mode                                                       |
| Synchronization     | n/a                 | Server and web catalogs are identical                                                                      |
| Architecture        | n/a                 | G1 and G2                                                                                                  |
| Harness             | `profile:core`      | G3: abort on invalid profile, result metadata                                                              |
| T1 and T2 CLI-first | `allOn()`           | All routes and commands are registered                                                                     |
| HTTP (after P13)    | `auth` on, then off | The same suite is run twice                                                                                |

The combinations that are continuously tested: catalog defaults (`pnpm check`), `coreProfile()`, `allOn()`, and each flag disabled individually (5 cases). The full space is only 2 to the power of 5 (32), but exhaustive testing is unnecessary because flags do not depend on one another.

## 11. Interactions with other features

**Authentication (P13).** There are no dependencies between flags, but `auth` interacts with gating:

- Off means absent: the identity container is not created, SQLite is not opened, `ZK_JWT_SECRET` is not read, and middleware is not mounted. The current HTTP suite remains valid without login.
- `GET /api/features` is placed before `authenticate`; the stub router for disabled features is placed after it.
- Protocol CLI commands are never gated; only identity commands are tagged with `auth`.
- The auth document is updated: phase number P11 becomes P13, and items P13.4, P13.5, and P13.6 mention the flag.

**CLI First (P12).** `Command.feature` and the `feature` field in `Operation` use this catalog. Tests T1 and T2 run with `allOn()`. The `features.show` operation (`GET /api/features`, `features` command) is registered in the manifest. Reference R8 in `cli-first.md` is corrected from Section 9 to Section 11.

**Disclosure control (P10).** Env variables `ZK_THRESHOLD_STEP` and `ZK_MIN_ANONYMITY_SET` become deprecated aliases for `disclosure-control`. The default behavior remains unchanged: off unless configured.

**Phase numbering.** P11 Feature Flags, P12 CLI First, P13 Authentication. The work order and checklist are in the patch TODO document.

## 12. Rollout (P11)

| Phase | Scope                                                                                    |
| ----- | ---------------------------------------------------------------------------------------- |
| P11.1 | Domain: name, catalog, `FeatureSet`, resolver, override parser                           |
| P11.2 | `features.config.json`, `loadFeatures`, container, legacy aliases                        |
| P11.3 | CLI: `Command.feature`, `FEATURE_DISABLED`, `features` command                           |
| P11.4 | HTTP: `gate`, 404 stub, `GET /api/features`, lazy docs                                   |
| P11.5 | Web: gateway, `featuresAtom`, `Nav`, `routeAtom`, synchronization test                   |
| P11.6 | Measurement isolation: G1 and G2 tests, `assertCoreProfile`, result metadata, `runBench` |
| P11.7 | Documentation and finalization                                                           |

P11.1 through P11.3 must be completed before P12 and P13 begin. The detailed checklist is in the patch TODO.

## 13. Risks and open decisions

**Risks**

- **Flag accumulation.** Every flag has a definition, owner, and scope in one catalog. Flags for features that have become stable are removed rather than left behind.
- **Server and web catalog drift.** Prevented by a synchronization test.
- **Flags leaking into the core path.** Prevented by G1; violations fail CI.
- **Results contaminated by local configuration.** Prevented by G3 and the `bench` override.
- **`auth` disabled by default.** Existing protections remain in place (`127.0.0.1` loopback and `localhostOnly`). The default is reconsidered at the end of P13.6.

**Decisions to confirm before P11.1**

1. Should `manual-flow` and `api-docs` be flags, or should the catalog be reduced to three flags (`auth`, `simulation`, `disclosure-control`)? Recommendation: keep all five, because `manual-flow` demonstrates gating in the client and `api-docs` enables lazy loading. 
   answer: keep all five
2. Should disabled feature routes respond with 404 (recommended) or 403? 
   answer: 404
3. May `bench` force `profile:core` on the child process (recommended: yes)?
   answer: yes
4. How long should the `ZK_THRESHOLD_STEP` alias be retained before removal?
   answer: decide it
