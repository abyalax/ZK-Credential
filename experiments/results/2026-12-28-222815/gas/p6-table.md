# P6 results

Generated 2026-12-28T15:28:15.267Z; 5 warm-up + 30 measured runs per configuration.

**Mode:** With gas measurement

## Absolute metrics

| Config | Constraints | Prove ms (mean ± std) | Prove median | Verify ms (mean ± std) | Verify median | Proof B | Payload B | Peak RSS MB | Gas |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| B4 | 10313 | 446.9 ± 15.3 | 445.3 | 8.58 ± 1.46 | 8.00 | 724 | 919 | 753.5 | 251386 |
| SD | - | 0.1 ± 0.0 | 0.1 | 0.21 ± 0.03 | 0.20 | 436 | 1204 | 151.2 | - |
| B2 | 9896 | 436.3 ± 18.4 | 431.9 | 8.46 ± 1.19 | 8.06 | 721 | 834 | 762.2 | - |
| B3 | 10311 | 453.7 ± 21.0 | 451.0 | 8.54 ± 1.20 | 8.08 | 721 | 834 | 769 | - |
| B1 | 62 | 42.6 ± 3.3 | 42.1 | 10.08 ± 1.97 | 10.13 | 721 | 755 | 490.3 | - |
| A | - | 0.0 ± 0.0 | 0.0 | 18.05 ± 0.58 | 17.95 | 255 | 580 | 364.7 | - |

## Overhead per step

| Step | Δ constraints | Δ prove ms | Δ prove | Δ verify ms | Δ verify | Δ payload B |
| --- | --- | --- | --- | --- | --- | --- |
| B1 -> B2 | 9834 | 393.6 | +923.2% | -1.61 | -16.0% | 79 |
| B2 -> B3 | 415 | 17.5 | +4.0% | 0.07 | +0.9% | 0 |
| B3 -> B4 | 2 | -6.8 | -1.5% | 0.05 | +0.5% | 85 |
| B1 -> B4 | 10251 | 404.3 | +948.2% | -1.50 | -14.8% | 164 |
| A -> B4 | - | 446.9 | +2166178.7% | -9.47 | -52.5% | 339 |
| A -> SD | - | 0.0 | +172.3% | -17.85 | -98.9% | 624 |
| SD -> B4 | - | 446.8 | +795384.7% | 8.38 | +4071.1% | -285 |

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
    "profile": "core",
    "enabled": []
  }
}
```
