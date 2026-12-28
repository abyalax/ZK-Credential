# P6 statistics

Median difference with a 95% percentile-bootstrap interval (10,000 resamples, seeded), two-sided
Mann-Whitney U (normal approximation), Holm correction over the three ablation steps per metric, and
Cliff's delta (positive: the second configuration is slower).

## Step significance

| Metric | Step | Family | Median Δ (ms) | 95% CI | p | p (Holm) | Cliff δ | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| prove | B1 -> B2 | ablation | 398.42 | [392.43, 410.61] | <0.0001 | <0.0001 | 1.00 (large) | distinguishable |
| prove | B2 -> B3 | ablation | 6.81 | [-7.63, 16.89] | 0.0701 | 0.1403 | 0.27 (small) | not distinguishable |
| prove | B3 -> B4 | ablation | -0.26 | [-9.25, 9.13] | 0.9234 | 0.9234 | -0.02 (negligible) | not distinguishable |
| prove | B1 -> B4 | context | 404.97 | [400.51, 412.41] | <0.0001 | <0.0001 | 1.00 (large) | distinguishable |
| prove | A -> B4 | context | 448.08 | [444.09, 455.46] | <0.0001 | <0.0001 | 1.00 (large) | distinguishable |
| prove | SD -> B4 | context | 448.04 | [444.05, 455.42] | <0.0001 | <0.0001 | 1.00 (large) | distinguishable |
| verify | B1 -> B2 | ablation | -1.94 | [-2.81, -0.49] | 0.0002 | 0.0007 | -0.56 (large) | distinguishable |
| verify | B2 -> B3 | ablation | 0.03 | [-0.40, 0.53] | 0.3555 | 0.7109 | 0.14 (negligible) | not distinguishable |
| verify | B3 -> B4 | ablation | 0.24 | [-0.27, 0.55] | 0.4290 | 0.7109 | 0.12 (negligible) | not distinguishable |
| verify | B1 -> B4 | context | -1.67 | [-2.51, -0.26] | 0.0156 | 0.0156 | -0.36 (medium) | distinguishable |
| verify | A -> B4 | context | -9.66 | [-9.95, -9.33] | <0.0001 | <0.0001 | -1.00 (large) | distinguishable |
| verify | SD -> B4 | context | 8.08 | [7.87, 8.37] | <0.0001 | <0.0001 | 1.00 (large) | distinguishable |

## Run stability

Mann-Whitney and the bootstrap assume interchangeable samples. A large half shift or a high lag-1
autocorrelation means the machine changed state during the run, so the p-values above describe that
state change as much as the circuit. Treat rows marked unstable as indicative only.

| Config | Metric | n | Median (ms) | p95 (ms) | Lag-1 | Half shift | Unstable |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A | prove | 30 | 0.02 | 0.07 | -0.01 | -27% | yes |
| A | verify | 30 | 17.94 | 19.37 | -0.09 | -1% | no |
| B1 | prove | 30 | 43.13 | 50.38 | -0.07 | 8% | no |
| B1 | verify | 30 | 9.94 | 12.50 | -0.24 | 21% | no |
| B3 | prove | 30 | 448.36 | 481.62 | -0.02 | 1% | no |
| B3 | verify | 30 | 8.03 | 12.24 | 0.36 | -2% | no |
| B4 | prove | 30 | 448.10 | 473.86 | 0.24 | -1% | no |
| B4 | verify | 30 | 8.27 | 12.22 | 0.41 | -1% | no |
| SD | prove | 30 | 0.06 | 0.08 | -0.22 | -10% | no |
| SD | verify | 30 | 0.19 | 0.25 | 0.47 | -11% | no |
| B2 | prove | 30 | 441.55 | 473.49 | 0.26 | 3% | no |
| B2 | verify | 30 | 8.01 | 10.49 | 0.33 | -1% | no |
