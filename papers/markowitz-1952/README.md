# The Portfolio Observatory

Interactive companion to Markowitz (1952), "Portfolio Selection",
*The Journal of Finance* 7(1), 77–91. DOI: 10.1111/j.1540-6261.1952.tb01525.x.

Three experiments on three illustrative assets (expected returns 6% / 10% /
14%, volatilities and pairwise correlations under the reader's control,
weights ≥ 0 summing to one as in the paper): the long-only efficient
frontier solved exactly as a quadratic program, the tangency portfolio and
capital allocation line (Tobin's 1958 extension, labelled as such), and the
diversification collapse V_n = σ²[ρ + (1−ρ)/n] as correlation approaches
one. Foundation and Advanced paths; Advanced covers QP/KKT conditions and
corner portfolios, two-fund separation with the A–B–C–D hyperbola, and
covariance geometry (eigenvalues, the PSD cone).

Source PDF: genuine JSTOR scan obtained free from UC Berkeley
(https://traders.berkeley.edu/papers/Markowitz.pdf), 16 physical pages
(JSTOR cover + printed pp. 77–91), SHA-256
`27d23c2700f5fd3d32341026bf7146c870d8926fe818c68ac653ff09af781e90`.
Not redistributed in this folder (JSTOR terms: personal, non-commercial
use); see `docs/paper-analysis.md`.

Run: `npm run dev --workspace papers/markowitz-1952` (port 5182).
Preview: port 4182. Tests: `npm run test --workspace papers/markowitz-1952`.
