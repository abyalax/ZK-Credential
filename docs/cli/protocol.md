# Protocol CLI (P7)

## Configuration

CLI configuration is loaded from `.env` (see `.env.example`). The `ISSUER_PRIVATE_KEY` environment variable is required.

## State Management

See docs on [state-management.md](../architecture/state-management.md)

## Command Behavior

See the [CLI Command Reference](../cli/command.md) for available commands and usage.

The following commands operate exclusively on local file stores or the scenario catalog:

- `credentials`
- `challenges`
- `scenarios`

These commands do not start containers and require neither a running blockchain nor `snarkjs`.

All command output uses the shared presenters in `src/interfaces/presenters/`, ensuring consistent response shapes with the HTTP API. See [HTTP API Operations](../ui/operations.md).

The `run` command returns:

- **Exit code `0`:** The run completes, regardless of its outcome.
- **Exit code `1`:** The run fails with `SCENARIO_UNKNOWN` or `SCENARIO_NOT_APPLICABLE`.

## Input and Exit Codes

GPA arguments must use decimal values (e.g. `3.75`), not scaled integers.

| Exit Code | Meaning                         |
| --------- | ------------------------------- |
| `0`       | Command completed successfully. |
| `1`       | Command execution failed.       |
| `2`       | Proof rejected by `verify`.     |

## Disclosure Control

The CLI supports optional holder-side disclosure control. See [Cumulative Disclosure (P10)](../protocol/protocol.md#cumulative-disclosure-p10).

Disclosure control is disabled by default and becomes active when either configuration variable below is set. Its state is persisted in `.zk-state/disclosure.json`.

| Variable               | Default | Description                                                                      |
| ---------------------- | ------: | -------------------------------------------------------------------------------- |
| `ZK_THRESHOLD_STEP`    |     `1` | Restricts `prove` to thresholds that are multiples of this step (scaled by 100). |
| `ZK_MIN_ANONYMITY_SET` |     `1` | Defines the minimum GPA range that must remain undisclosed (scaled by 100).      |

When disclosure control is enabled, `prove` may also fail with:

- `THRESHOLD_NOT_ON_GRID` — The requested threshold does not satisfy the configured step.
- `DISCLOSURE_BUDGET_EXHAUSTED` — The remaining disclosure budget is insufficient to generate the proof.