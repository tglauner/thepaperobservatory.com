# The No-Arbitrage Observatory

Interactive companion to Harrison & Kreps (1979), "Martingales and arbitrage
in multiperiod securities markets", *Journal of Economic Theory* 20(3),
381–408. DOI: 10.1016/0022-0531(79)90043-7.

Three experiments in a three-state toy market: a stock-price slider crossing
the no-arbitrage boundary (the feasible martingale-measure segment appears,
collapses to a non-equivalent corner, then vanishes), the explicit arbitrage
portfolio when no equivalent measure exists (versus strictly positive state
prices when one does), and the same test applied conditionally at a
second-period node. Foundation and Advanced paths; the Advanced text states
the first fundamental theorem, the separating-hyperplane proof, equivalence
Q ~ P, the conditional martingale property, and Kreps' later no-free-lunch
refinement. Existence of Q here; uniqueness/completeness is the separate
Harrison–Pliska (1981) exhibit.

Source PDF: unavailable (journal paywalled; only the publisher's first-page
preview is public). No source hash is recorded — see
`docs/paper-analysis.md`.

Run: `npm run dev --workspace papers/harrison-kreps-1979` (port 5184).
Tests: `npm run test --workspace papers/harrison-kreps-1979`.
