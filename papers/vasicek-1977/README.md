# The Vasicek Observatory

Interactive companion to Vasicek (1977), "An equilibrium characterization of
the term structure", *Journal of Financial Economics* 5(2), 177–188.
DOI: 10.1016/0304-405X(77)90016-2.

Three experiments: seeded Ornstein–Uhlenbeck short-rate paths with
κ/θ/σ sliders and the stationary negative-rate probability; the three
yield-curve shapes (upward / humped / inverted) with the market price of
risk λ; and the affine bond price P = A(τ)e^(−B(τ)r) with B saturating at
1/κ. Foundation and Advanced paths; Advanced covers the exact OU transition
law, the degenerate Riccati equation for B, and equilibrium vs no-arbitrage.

Source PDF: genuine journal copy preserved locally as `vasicek-1977.pdf`
(12 pages, 643,885 bytes, SHA-256
`9bf2c60dec308cb6ef020700865ed5779c3d010d2258035f27ab0c4aa3aa08c0`),
excluded from the public build — see `docs/paper-analysis.md`.

Run: `npm run dev --workspace papers/vasicek-1977` (port 5186).
Preview: port 4186. Tests: `npm run test --workspace papers/vasicek-1977`.
