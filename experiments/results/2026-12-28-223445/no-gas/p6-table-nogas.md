# P6 results

Generated 2026-12-28T15:34:45.659Z; 5 warm-up + 30 measured runs per configuration.

**Mode:** No gas measurement

## Absolute metrics

| Config | Constraints | Prove ms (mean ± std) | Prove median | Verify ms (mean ± std) | Verify median | Proof B | Payload B | Peak RSS MB | Gas |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A | - | 0.0 ± 0.0 | 0.0 | 17.91 ± 0.52 | 17.76 | 255 | 580 | 368 | - |
| B2 | 9896 | 441.1 ± 16.5 | 439.8 | 8.56 ± 1.23 | 7.97 | 725 | 838 | 756.8 | - |
| B4 | 10313 | 446.9 ± 14.8 | 442.6 | 8.84 ± 1.57 | 8.22 | 725 | 920 | 759.4 | - |
| B3 | 10311 | 448.9 ± 20.9 | 443.0 | 8.41 ± 1.01 | 7.92 | 724 | 837 | 758.7 | - |
| B1 | 62 | 42.1 ± 2.7 | 41.7 | 10.30 ± 1.78 | 10.58 | 724 | 758 | 484.1 | - |
| SD | - | 0.1 ± 0.0 | 0.1 | 0.22 ± 0.09 | 0.19 | 436 | 1204 | 151.8 | - |

## Overhead per step

| Step | Δ constraints | Δ prove ms | Δ prove | Δ verify ms | Δ verify | Δ payload B |
| --- | --- | --- | --- | --- | --- | --- |
| B1 -> B2 | 9834 | 399.0 | +947.4% | -1.74 | -16.9% | 80 |
| B2 -> B3 | 415 | 7.8 | +1.8% | -0.15 | -1.8% | -1 |
| B3 -> B4 | 2 | -2.0 | -0.4% | 0.42 | +5.0% | 83 |
| B1 -> B4 | 10251 | 404.7 | +961.0% | -1.46 | -14.2% | 162 |
| A -> B4 | - | 446.8 | +2129866.5% | -9.07 | -50.7% | 340 |
| A -> SD | - | 0.0 | +177.2% | -17.69 | -98.8% | 624 |
| SD -> B4 | - | 446.8 | +768196.7% | 8.62 | +3980.7% | -284 |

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
    "profile": "core",
    "enabled": []
  }
}
```
