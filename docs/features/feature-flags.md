# Feature Flags (P11)

Feature flags control which optional components are enabled. The resolved flags affect which commands are available and how the system behaves. See [feature-flag.md](../architecture/feature-flag.md) for full documentation.

## Flag Catalog

| Flag Const           | Value Format           | Description                                                                                                              |
| -------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `auth`               | `on/off`               | Identity container, `/api/auth/*`, authentication middleware and identity-management commands                            |
| `simulation`         | `on/off`               | Scenario runs: `/api/scenarios`, `/api/runs`, SSE, the scenarios and run commands, Simulator page                        |
| `manual-flow`        | `on/off`               | `/api/issuer`, `/api/holder`, `/api/verifier` and the Issuer, Holder and Verifier pages                                  |
| `disclosure-control` | `on/off` (with params) | Holder-side cumulative disclosure control wired into generateProof; accepts `thresholdStep` and `minAnonymitySet` params |
| `api-docs`           | `on/off`               | `GET /api/docs` and `GET /api/openapi.json`                                                                              |

**Override behavior.** Flags are resolved from (highest to lowest precedence):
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
