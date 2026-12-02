# Cumulative threshold leakage (P10)

## The gap

The statement proved is $\text{GPA} \ge T$ with $T$ public. The protocol docs and the thesis chapters say the verifier
"learns only $T$". That holds for one proof. It is not a bound on what a verifier learns from several.

The GPA is an integer $g \in \{0, \dots, 400\}$ (GPA $\times$ 100), so $|\mathcal{G}| = 401$ values and the prior
entropy is $H_0 = \log_2 401 \approx 8.65$ bits. Each answer to a threshold request is one bit:

- a valid proof means $g \ge T$,
- a refusal because the holder cannot prove means $g < T$ (the verifier sees that no proof arrives).

A verifier that picks $T$ adaptively halves the interval of possible values at every request and needs
$\lceil \log_2 401 \rceil = 9$ requests to identify $g$ exactly. Nothing in the circuit, the challenge flow or the
verifier policy stops this: every request is a legitimate, fresh-challenge, correctly bound proof request.
Verifiers can also pool what they saw, or use many `verifierId` values, so a per-verifier limit does not help.
The P5 attack catalogue does not contain it because it attacks what the statement reveals, not soundness.

## Model

For one credential let the verifiers' joint knowledge be the interval $[lo, hi]$ with $lo \le g \le hi$,
starting from $[0, 400]$. An answered request with threshold $T$ updates it:

$$
[lo, hi] \leftarrow
\begin{cases}
[\max(lo, T),\ hi] & \text{if a proof is given } (g \ge T)\\
[lo,\ \min(hi, T-1)] & \text{if the holder cannot prove } (g < T)
\end{cases}
$$

The anonymity set is $n = hi - lo + 1$ and the information gained is $\log_2 401 - \log_2 n$ bits.

## Control

The holder answers only if every outcome that is still possible keeps $n \ge k$ (`minAnonymitySet`), or adds no
information, and only for thresholds on a grid of step $s$ (`thresholdStep`). The decision depends on $[lo, hi]$
and $T$, never on $g$, so a refusal is not an extra signal. Knowledge is kept per credential in a
`DisclosureLedger`, and failed attempts are recorded because they leak $g < T$.

Guarantee (tested exhaustively for all 401 values of $g$ against a clairvoyant adversary that knows $g$ and always
asks the most informative allowed threshold): the final anonymity set is at least $k$.

## Results

`pnpm experiment:privacy`, deterministic, all 401 GPA values per row. "Bisection" is an adversary that does not
know $g$ and asks the allowed threshold splitting the remaining range most evenly. "Clairvoyant" is the upper
bound. "Usable" is the share of grid thresholds that can still be proven on a fresh credential.

| Step | Min set | Exactly identified (bisection) | Mean final set | Leaked bits | Max requests | Clairvoyant min set | Usable 1st request | Common thresholds served     |
| ---- | ------- | ------------------------------ | -------------- | ----------- | ------------ | ------------------- | ------------------ | ---------------------------- |
| none | none    | 100.0%                         | 1.0            | 8.65        | 9            | 1                   | 100.0%             | 2.00, 2.50, 3.00, 3.50, 3.75 |
| 1    | 25      | 0.0%                           | 25.1           | 4.00        | 4            | 25                  | 88.0%              | 2.00, 2.50, 3.00, 3.50, 3.75 |
| 1    | 50      | 0.0%                           | 50.1           | 3.00        | 3            | 50                  | 75.6%              | 2.00, 2.50, 3.00, 3.50       |
| 1    | 100     | 0.0%                           | 100.3          | 2.00        | 2            | 100                 | 50.6%              | 2.00, 2.50, 3.00             |
| 25   | 25      | 0.0%                           | 25.1           | 4.00        | 4            | 25                  | 94.1%              | 2.00, 2.50, 3.00, 3.50, 3.75 |
| 25   | 50      | 0.0%                           | 50.1           | 3.00        | 3            | 50                  | 82.4%              | 2.00, 2.50, 3.00, 3.50       |
| 25   | 100     | 0.0%                           | 100.3          | 2.00        | 2            | 100                 | 58.8%              | 2.00, 2.50, 3.00             |

The full grid (steps 1, 5, 25 and minimum sets 10, 25, 50, 100) is in
`experiments/results/2026-12-02-051203/privacy/p10-threshold-leakage.csv`.

Reading: with no control, 9 requests identify every GPA. With step 25 and a minimum set of 50, no adversary gets
below a 0.50-point window (3 bits leaked in the worst case), and the thresholds 2.00 to 3.50 stay provable. The price
is that a threshold above 3.50 cannot be proven under this policy, which matters for cum laude style requirements.

## Limits

- The model assumes a uniform prior. Real GPAs cluster in a narrow band (about 3.0 to 3.9), so the effective anonymity
  set is smaller than $n$. A prior-aware policy would be a follow-up.
- The gate is holder policy. A verifier cannot be forced to ask few questions, and a holder who disables it, or who
  holds several credentials with the same GPA, is not protected.
- The ledger is atomic inside one process only (the file ledger is shared by CLI processes but not locked across them).
- This is not differential privacy: there is no noise, only a bound on the interval.
