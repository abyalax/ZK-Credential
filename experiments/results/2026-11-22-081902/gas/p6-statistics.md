# P6 statistics

Median difference with a 95% percentile-bootstrap interval (10,000 resamples, seeded), two-sided
Mann-Whitney U (normal approximation), Holm correction over the three ablation steps per metric, and
Cliff's delta (positive: the second configuration is slower).

## Step significance

| Metric | Step     | Family   | Median Δ (ms) | 95% CI            | p       | p (Holm) | Cliff δ        | Verdict                       |
| ------ | -------- | -------- | ------------- | ----------------- | ------- | -------- | -------------- | ----------------------------- |
| prove  | B1 -> B2 | ablation | 602.67        | [571.93, 630.46]  | <0.0001 | <0.0001  | 1.00 (large)   | distinguishable               |
| prove  | B2 -> B3 | ablation | 567.37        | [172.48, 851.10]  | <0.0001 | <0.0001  | 0.70 (large)   | unreliable (unstable samples) |
| prove  | B3 -> B4 | ablation | -482.24       | [-766.14, -74.80] | 0.0163  | 0.0163   | -0.36 (medium) | unreliable (unstable samples) |
| prove  | B1 -> B4 | context  | 687.81        | [643.32, 746.47]  | <0.0001 | <0.0001  | 1.00 (large)   | distinguishable               |
| prove  | A -> B4  | context  | 734.39        | [691.44, 792.51]  | <0.0001 | <0.0001  | 1.00 (large)   | distinguishable               |
| verify | B1 -> B2 | ablation | 478.77        | [417.69, 491.58]  | <0.0001 | <0.0001  | 1.00 (large)   | distinguishable               |
| verify | B2 -> B3 | ablation | 174.50        | [118.82, 235.73]  | <0.0001 | <0.0001  | 0.69 (large)   | unreliable (unstable samples) |
| verify | B3 -> B4 | ablation | -130.91       | [-237.27, -41.59] | 0.0215  | 0.0215   | -0.35 (medium) | unreliable (unstable samples) |
| verify | B1 -> B4 | context  | 522.35        | [419.54, 592.77]  | <0.0001 | <0.0001  | 1.00 (large)   | distinguishable               |
| verify | A -> B4  | context  | 512.54        | [409.75, 583.14]  | <0.0001 | <0.0001  | 1.00 (large)   | distinguishable               |

## Run stability

Mann-Whitney and the bootstrap assume interchangeable samples. A large half shift or a high lag-1
autocorrelation means the machine changed state during the run, so the p-values above describe that
state change as much as the circuit. Treat rows marked unstable as indicative only.

| Config | Metric | n   | Median (ms) | p95 (ms) | Lag-1 | Half shift | Unstable |
| ------ | ------ | --- | ----------- | -------- | ----- | ---------- | -------- |
| A      | prove  | 30  | 0.03        | 0.05     | 0.22  | -22%       | no       |
| A      | verify | 30  | 20.46       | 25.63    | 0.41  | -4%        | no       |
| B1     | prove  | 30  | 46.60       | 58.58    | 0.50  | 8%         | yes      |
| B1     | verify | 30  | 10.64       | 13.46    | 0.04  | 6%         | no       |
| B2     | prove  | 30  | 649.28      | 780.46   | 0.21  | 17%        | no       |
| B2     | verify | 30  | 489.41      | 588.28   | 0.65  | 30%        | yes      |
| B3     | prove  | 30  | 1216.65     | 1803.58  | 0.87  | 118%       | yes      |
| B3     | verify | 30  | 663.91      | 771.55   | 0.41  | 22%        | no       |
| B4     | prove  | 30  | 734.41      | 1591.19  | 0.88  | 30%        | yes      |
| B4     | verify | 30  | 533.00      | 796.15   | 0.74  | -4%        | yes      |
