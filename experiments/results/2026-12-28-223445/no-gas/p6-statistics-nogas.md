# P6 statistics

Median difference with a 95% percentile-bootstrap interval (10,000 resamples, seeded), two-sided
Mann-Whitney U (normal approximation), Holm correction over the three ablation steps per metric, and
Cliff's delta (positive: the second configuration is slower).

## Step significance

| Metric | Step | Family | Median Δ (ms) | 95% CI | p | p (Holm) | Cliff δ | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| prove | B1 -> B2 | ablation | 398.08 | [388.50, 407.84] | <0.0001 | <0.0001 | 1.00 (large) | distinguishable |
| prove | B2 -> B3 | ablation | 3.22 | [-9.38, 18.72] | 0.1669 | 0.3337 | 0.21 (small) | not distinguishable |
| prove | B3 -> B4 | ablation | -0.44 | [-14.02, 12.76] | 0.9000 | 0.9000 | 0.02 (negligible) | not distinguishable |
| prove | B1 -> B4 | context | 400.86 | [394.48, 412.81] | <0.0001 | <0.0001 | 1.00 (large) | distinguishable |
| prove | A -> B4 | context | 442.59 | [436.23, 454.52] | <0.0001 | <0.0001 | 1.00 (large) | distinguishable |
| prove | SD -> B4 | context | 442.55 | [436.19, 454.48] | <0.0001 | <0.0001 | 1.00 (large) | distinguishable |
| verify | B1 -> B2 | ablation | -2.62 | [-3.41, -1.16] | 0.0001 | 0.0004 | -0.58 (large) | distinguishable |
| verify | B2 -> B3 | ablation | -0.05 | [-0.66, 0.50] | 0.9000 | 0.9000 | -0.02 (negligible) | not distinguishable |
| verify | B3 -> B4 | ablation | 0.30 | [-0.28, 0.71] | 0.1624 | 0.3248 | 0.21 (small) | not distinguishable |
| verify | B1 -> B4 | context | -2.36 | [-3.21, -1.04] | 0.0012 | 0.0012 | -0.49 (large) | distinguishable |
| verify | A -> B4 | context | -9.54 | [-9.89, -9.15] | <0.0001 | <0.0001 | -1.00 (large) | distinguishable |
| verify | SD -> B4 | context | 8.03 | [7.71, 8.39] | <0.0001 | <0.0001 | 1.00 (large) | distinguishable |

## Run stability

Mann-Whitney and the bootstrap assume interchangeable samples. A large half shift or a high lag-1
autocorrelation means the machine changed state during the run, so the p-values above describe that
state change as much as the circuit. Treat rows marked unstable as indicative only.

| Config | Metric | n | Median (ms) | p95 (ms) | Lag-1 | Half shift | Unstable |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A | prove | 30 | 0.02 | 0.07 | 0.06 | -23% | no |
| A | verify | 30 | 17.76 | 18.90 | 0.06 | 0% | no |
| B2 | prove | 30 | 439.83 | 467.53 | 0.35 | 3% | no |
| B2 | verify | 30 | 7.97 | 10.86 | 0.17 | -7% | no |
| B4 | prove | 30 | 442.61 | 470.04 | 0.23 | 1% | no |
| B4 | verify | 30 | 8.22 | 12.40 | 0.12 | -3% | no |
| B3 | prove | 30 | 443.05 | 481.37 | 0.19 | 2% | no |
| B3 | verify | 30 | 7.92 | 10.16 | 0.22 | 1% | no |
| B1 | prove | 30 | 41.74 | 46.93 | 0.01 | -1% | no |
| B1 | verify | 30 | 10.58 | 12.74 | -0.01 | 7% | no |
| SD | prove | 30 | 0.06 | 0.07 | 0.29 | -5% | no |
| SD | verify | 30 | 0.19 | 0.25 | 0.09 | -7% | no |
