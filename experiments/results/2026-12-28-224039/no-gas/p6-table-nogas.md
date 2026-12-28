# P6 results

Generated 2026-12-28T15:40:39.011Z; 5 warm-up + 30 measured runs per configuration.

**Mode:** No gas measurement

## Absolute metrics

| Config | Constraints | Prove ms (mean ± std) | Prove median | Verify ms (mean ± std) | Verify median | Proof B | Payload B | Peak RSS MB | Gas |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| B1 | 62 | 40.9 ± 2.4 | 40.2 | 10.39 ± 1.60 | 10.50 | 722 | 756 | 489.6 | - |
| B4 | 10313 | 450.2 ± 12.5 | 450.7 | 8.60 ± 1.05 | 8.10 | 724 | 919 | 742.1 | - |
| A | - | 0.0 ± 0.0 | 0.0 | 17.90 ± 0.58 | 17.78 | 255 | 580 | 366.6 | - |
| B2 | 9896 | 439.3 ± 12.2 | 436.4 | 8.96 ± 1.37 | 8.46 | 723 | 836 | 760.3 | - |
| SD | - | 0.1 ± 0.0 | 0.1 | 0.20 ± 0.03 | 0.19 | 436 | 1204 | 150.9 | - |
| B3 | 10311 | 448.5 ± 14.3 | 445.4 | 8.48 ± 1.19 | 7.92 | 723 | 836 | 748.1 | - |

## Overhead per step

| Step | Δ constraints | Δ prove ms | Δ prove | Δ verify ms | Δ verify | Δ payload B |
| --- | --- | --- | --- | --- | --- | --- |
| B1 -> B2 | 9834 | 398.4 | +973.1% | -1.42 | -13.7% | 80 |
| B2 -> B3 | 415 | 9.2 | +2.1% | -0.48 | -5.4% | 0 |
| B3 -> B4 | 2 | 1.7 | +0.4% | 0.12 | +1.4% | 83 |
| B1 -> B4 | 10251 | 409.3 | +999.8% | -1.79 | -17.2% | 163 |
| A -> B4 | - | 450.2 | +2307200.1% | -9.30 | -52.0% | 339 |
| A -> SD | - | 0.0 | +186.2% | -17.69 | -98.9% | 624 |
| SD -> B4 | - | 450.2 | +805947.3% | 8.39 | +4112.3% | -285 |

Gas: Skipped (--no-gas).

## Environment

```json
{
  "node": "v22.23.5",
  "os": "win32 10.0.26300 (x64)",
  "cpuModel": "13th Gen Intel(R) Core(TM) i5-13420H",
  "cpuCores": 12,
  "totalMemoryGb": 23.7,
  "nativeCircom": "circom compiler 2.2.3",
  "packages": {
    "snarkjs": "0.7.6",
    "circomlibjs": "0.1.7",
    "circomlib": "2.0.5",
    "circom2": "0.2.23",
    "hardhat": "3.22.0",
    "viem": "2.58.1",
    "tsx": "4.23.15"
  },
  "features": {
    "profile": "custom",
    "enabled": [
      "simulation",
      "manual-flow",
      "api-docs"
    ]
  }
}
```
