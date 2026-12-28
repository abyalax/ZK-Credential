# P6 results

Generated 2026-12-28T15:37:46.558Z; 5 warm-up + 30 measured runs per configuration.

**Mode:** With gas measurement

## Absolute metrics

| Config | Constraints | Prove ms (mean ± std) | Prove median | Verify ms (mean ± std) | Verify median | Proof B | Payload B | Peak RSS MB | Gas |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A | - | 0.0 ± 0.0 | 0.0 | 18.16 ± 0.77 | 17.94 | 255 | 580 | 364.1 | - |
| B1 | 62 | 43.8 ± 3.8 | 43.1 | 9.86 ± 1.63 | 9.94 | 721 | 755 | 457 | - |
| B3 | 10311 | 453.3 ± 17.2 | 448.4 | 8.70 ± 1.49 | 8.03 | 722 | 835 | 754.3 | - |
| B4 | 10313 | 451.6 ± 12.8 | 448.1 | 8.92 ± 1.70 | 8.27 | 722 | 917 | 759.8 | 251386 |
| SD | - | 0.1 ± 0.0 | 0.1 | 0.20 ± 0.03 | 0.19 | 436 | 1204 | 151 | - |
| B2 | 9896 | 445.7 ± 15.3 | 441.5 | 8.44 ± 1.07 | 8.01 | 724 | 837 | 763.7 | - |

## Overhead per step

| Step | Δ constraints | Δ prove ms | Δ prove | Δ verify ms | Δ verify | Δ payload B |
| --- | --- | --- | --- | --- | --- | --- |
| B1 -> B2 | 9834 | 401.9 | +917.3% | -1.42 | -14.4% | 82 |
| B2 -> B3 | 415 | 7.7 | +1.7% | 0.26 | +3.1% | -2 |
| B3 -> B4 | 2 | -1.8 | -0.4% | 0.22 | +2.5% | 82 |
| B1 -> B4 | 10251 | 407.8 | +930.8% | -0.94 | -9.6% | 162 |
| A -> B4 | - | 451.5 | +2168806.8% | -9.24 | -50.9% | 337 |
| A -> SD | - | 0.0 | +179.5% | -17.96 | -98.9% | 624 |
| SD -> B4 | - | 451.5 | +775965.1% | 8.71 | +4289.4% | -287 |

Gas: estimateGas of CredentialVerifier.verifyCredential on in-process Hardhat; challenge check is off-chain (no gas).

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
