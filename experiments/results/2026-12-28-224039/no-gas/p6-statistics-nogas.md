# P6 statistics

Median difference with a 95% percentile-bootstrap interval (10,000 resamples, seeded), two-sided
Mann-Whitney U (normal approximation), Holm correction over the three ablation steps per metric, and
Cliff's delta (positive: the second configuration is slower).

## Step significance

| Metric | Step | Family | Median Δ (ms) | 95% CI | p | p (Holm) | Cliff δ | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| prove | B1 -> B2 | ablation | 396.11 | [392.29, 399.89] | <0.0001 | <0.0001 | 1.00 (large) | distinguishable |
| prove | B2 -> B3 | ablation | 9.01 | [4.88, 13.74] | 0.0012 | 0.0023 | 0.49 (large) | distinguishable |
| prove | B3 -> B4 | ablation | 5.35 | [-4.05, 8.42] | 0.3403 | 0.3403 | 0.14 (negligible) | not distinguishable |
| prove | B1 -> B4 | context | 410.47 | [401.49, 412.93] | <0.0001 | <0.0001 | 1.00 (large) | distinguishable |
| prove | A -> B4 | context | 450.70 | [442.00, 452.93] | <0.0001 | <0.0001 | 1.00 (large) | distinguishable |
| prove | SD -> B4 | context | 450.66 | [441.96, 452.89] | <0.0001 | <0.0001 | 1.00 (large) | distinguishable |
| verify | B1 -> B2 | ablation | -2.04 | [-3.07, -0.87] | 0.0006 | 0.0019 | -0.52 (large) | unreliable (unstable samples) |
| verify | B2 -> B3 | ablation | -0.54 | [-1.57, 0.30] | 0.1297 | 0.2593 | -0.23 (small) | unreliable (unstable samples) |
| verify | B3 -> B4 | ablation | 0.17 | [-0.43, 0.84] | 0.4035 | 0.4035 | 0.13 (negligible) | not distinguishable |
| verify | B1 -> B4 | context | -2.41 | [-3.22, -1.55] | <0.0001 | <0.0001 | -0.64 (large) | distinguishable |
| verify | A -> B4 | context | -9.68 | [-9.96, -9.01] | <0.0001 | <0.0001 | -1.00 (large) | distinguishable |
| verify | SD -> B4 | context | 7.90 | [7.63, 8.57] | <0.0001 | <0.0001 | 1.00 (large) | distinguishable |

## Run stability

Mann-Whitney and the bootstrap assume interchangeable samples. A large half shift or a high lag-1
autocorrelation means the machine changed state during the run, so the p-values above describe that
state change as much as the circuit. Treat rows marked unstable as indicative only.

| Config | Metric | n | Median (ms) | p95 (ms) | Lag-1 | Half shift | Unstable |
| --- | --- | --- | --- | --- | --- | --- | --- |
| B1 | prove | 30 | 40.24 | 45.01 | 0.11 | 1% | no |
| B1 | verify | 30 | 10.50 | 12.27 | -0.28 | 3% | no |
| B4 | prove | 30 | 450.72 | 471.37 | 0.17 | -2% | no |
| B4 | verify | 30 | 8.10 | 10.52 | 0.23 | -0% | no |
| A | prove | 30 | 0.01 | 0.07 | 0.02 | -34% | yes |
| A | verify | 30 | 17.78 | 18.64 | 0.15 | -1% | no |
| B2 | prove | 30 | 436.35 | 464.51 | -0.02 | -1% | no |
| B2 | verify | 30 | 8.46 | 11.20 | 0.51 | -2% | yes |
| SD | prove | 30 | 0.05 | 0.07 | -0.10 | -5% | no |
| SD | verify | 30 | 0.19 | 0.25 | 0.45 | -7% | no |
| B3 | prove | 30 | 445.36 | 480.06 | 0.22 | -0% | no |
| B3 | verify | 30 | 7.92 | 10.93 | 0.23 | -0% | no |
