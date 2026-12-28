# P6 statistics

Median difference with a 95% percentile-bootstrap interval (10,000 resamples, seeded), two-sided
Mann-Whitney U (normal approximation), Holm correction over the three ablation steps per metric, and
Cliff's delta (positive: the second configuration is slower).

## Step significance

| Metric | Step | Family | Median Δ (ms) | 95% CI | p | p (Holm) | Cliff δ | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| prove | B1 -> B2 | ablation | 389.76 | [382.35, 397.86] | <0.0001 | <0.0001 | 1.00 (large) | distinguishable |
| prove | B2 -> B3 | ablation | 19.13 | [6.57, 28.78] | 0.0007 | 0.0015 | 0.51 (large) | distinguishable |
| prove | B3 -> B4 | ablation | -5.77 | [-15.73, 5.53] | 0.2772 | 0.2772 | -0.16 (small) | not distinguishable |
| prove | B1 -> B4 | context | 403.12 | [396.79, 407.93] | <0.0001 | <0.0001 | 1.00 (large) | distinguishable |
| prove | A -> B4 | context | 445.25 | [439.99, 449.90] | <0.0001 | <0.0001 | 1.00 (large) | distinguishable |
| prove | SD -> B4 | context | 445.21 | [439.95, 449.86] | <0.0001 | <0.0001 | 1.00 (large) | distinguishable |
| verify | B1 -> B2 | ablation | -2.07 | [-3.13, -0.54] | 0.0003 | 0.0008 | -0.55 (large) | distinguishable |
| verify | B2 -> B3 | ablation | 0.02 | [-0.37, 0.59] | 0.9117 | 1.0000 | -0.02 (negligible) | not distinguishable |
| verify | B3 -> B4 | ablation | -0.08 | [-0.68, 0.45] | 0.7845 | 1.0000 | 0.04 (negligible) | not distinguishable |
| verify | B1 -> B4 | context | -2.14 | [-3.21, -0.56] | 0.0005 | 0.0005 | -0.53 (large) | distinguishable |
| verify | A -> B4 | context | -9.96 | [-10.14, -9.44] | <0.0001 | <0.0001 | -1.00 (large) | distinguishable |
| verify | SD -> B4 | context | 7.79 | [7.64, 8.24] | <0.0001 | <0.0001 | 1.00 (large) | distinguishable |

## Run stability

Mann-Whitney and the bootstrap assume interchangeable samples. A large half shift or a high lag-1
autocorrelation means the machine changed state during the run, so the p-values above describe that
state change as much as the circuit. Treat rows marked unstable as indicative only.

| Config | Metric | n | Median (ms) | p95 (ms) | Lag-1 | Half shift | Unstable |
| --- | --- | --- | --- | --- | --- | --- | --- |
| B4 | prove | 30 | 445.26 | 472.34 | 0.26 | 1% | no |
| B4 | verify | 30 | 8.00 | 11.14 | 0.28 | -2% | no |
| SD | prove | 30 | 0.05 | 0.07 | 0.13 | -9% | no |
| SD | verify | 30 | 0.20 | 0.25 | 0.42 | 2% | no |
| B2 | prove | 30 | 431.90 | 462.80 | 0.28 | 3% | no |
| B2 | verify | 30 | 8.06 | 10.24 | 0.30 | -2% | no |
| B3 | prove | 30 | 451.03 | 492.65 | 0.36 | 4% | no |
| B3 | verify | 30 | 8.08 | 10.72 | 0.30 | -2% | no |
| B1 | prove | 30 | 42.14 | 47.38 | 0.18 | 0% | no |
| B1 | verify | 30 | 10.13 | 12.64 | -0.09 | -12% | no |
| A | prove | 30 | 0.01 | 0.07 | 0.01 | -26% | yes |
| A | verify | 30 | 17.95 | 18.92 | 0.14 | 1% | no |
