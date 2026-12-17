# Paper analysis — Markowitz (1952)

## Citation (verified)
Harry Markowitz, "Portfolio Selection", *The Journal of Finance* 7(1),
March 1952, pp. 77–91. DOI 10.1111/j.1540-6261.1952.tb01525.x.
Verified Dec 16, 2026 against the Wiley Online Library DOI record
(volume 7, issue 1, pp. 77–91, first published March 1952, author at
The Rand Corporation; work done at the Cowles Commission, reprinted as
Cowles Commission Paper, New Series, No. 60).

## Source acquisition — genuine free PDF obtained
- URL: https://traders.berkeley.edu/papers/Markowitz.pdf (UC Berkeley host)
- Content: JSTOR scan of the journal article. Physical page 1 is the JSTOR
  cover sheet (citation, stable URL, terms of use, download stamp
  Mon Sep 3, 2007); physical pages 2–16 are printed pp. 77–91.
- Physical pages: 16. Printed pages: 77–91 (15). Printed-page offset: 75
  (printed page = physical page + 75).
- Size: 465,824 bytes. SHA-256:
  `27d23c2700f5fd3d32341026bf7146c870d8926fe818c68ac653ff09af781e90`
- Redistribution: not established — the JSTOR cover restricts use to
  personal, non-commercial purposes. The PDF is therefore **not** copied
  into this folder or any public artifact; the exhibit links to the
  Berkeley-hosted copy and records the hash so the coordinator can pin
  `sourceHash` in `shared/catalog.js` to a genuine value.
- A second candidate (Boston University, polymer.bu.edu) returned a
  truncated/corrupt file on repeated download and was discarded.

## Core claims (grounded in the source PDF)
- Two stages: forming beliefs, then choosing a portfolio given beliefs;
  the paper addresses the second (p. 77).
- Maximising discounted/anticipated return is rejected: it "never implies
  the superiority of diversification" and puts all funds in one security;
  with short sales allowed, an infinite amount (pp. 77–79).
- The E–V rule: expected return desirable, variance undesirable (p. 79).
  Diversification is implied, but "diversification cannot eliminate all
  variance" for intercorrelated securities (p. 79).
- Definitions: E = Σ X_i μ_i, V = Σ_i Σ_j X_i X_j σ_ij, with σ_ij the
  covariance, expressible via correlation coefficients; X_i ≥ 0 (no short
  sales), Σ X_i = 1 (pp. 80–81).
- Efficient (E, V) combinations and efficient portfolios; computation of
  the efficient set; conditions for practical use (pp. 82–83).
- Geometric treatment for the 3-security case (pp. 83–87) and 4-security
  case (p. 88): attainable set in weight space, isovariance curves,
  critical line, corner cases (a security never enters; two securities
  with equal μ; a single efficient portfolio). Plotting V against E for
  efficient portfolios gives connected parabola segments (p. 88).
- Plausibility: the E–V rule implies "the right kind of diversification
  for the right reason"; discussion of skewness (third moment M_3) and
  utility U(E, V, M_3); uses in theory and in actual selection, requiring
  procedures combining statistical technique with judgement (pp. 89–91).
- No empirical calibration: beliefs (μ_i, σ_ij) are taken as given.

## Exhibit reconstruction (labelled as such on the page)
Three illustrative assets, μ = 6% / 10% / 14%, default σ = 10% / 16% / 24%,
default correlations ρ = 0.30 / 0.10 / 0.50 — invented for teaching, not
from the paper. The long-only frontier is the QP
min wᵀΣw s.t. 1ᵀw = 1, μᵀw = E*, w ≥ 0, solved exactly by enumerating
supports (faces of the simplex) and solving the linear KKT system on each;
default GMV ≈ 9.34% volatility at E ≈ 7.13%, tangency at r_f = 3% has
Sharpe ≈ 0.55. Experiment 03 is the equicorrelated equal-weight formula
V_n = σ²[ρ + (1−ρ)/n] with floor ρσ².

Attribution discipline: the tangency portfolio, capital allocation line
and Sharpe ratio are **not** in Markowitz (1952) — they are Tobin (1958)
and Sharpe (1966) — and the exhibit says so. Two-fund separation and the
A–B–C–D hyperbola are presented as the modern algebraic form of the
paper's geometry, likewise labelled. Impossible correlation triples
(non-PSD Σ) are detected and flagged rather than silently plotted.

All numbers recomputed by `src/lib/markowitz.js` and asserted in
`tests/math.test.js` (18 tests).

## Limits
Illustrative beliefs, not estimates; one-period mean-variance only (no
skewness, estimation error, or dynamics — the paper itself flags the
first); tangency/two-fund material is a labelled later extension; source
PDF linked, not hosted, for the redistribution reason above.
