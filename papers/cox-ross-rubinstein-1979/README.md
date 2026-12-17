# The Binomial Observatory

Interactive companion to Cox, Ross & Rubinstein (1979), "Option pricing:
A simplified approach", *Journal of Financial Economics* 7(3), 229–263.
DOI: 10.1016/0304-405X(79)90015-1.

Three experiments driven by one set of sliders (spot, strike, σ, rate,
expiry, steps, call/put, European/American): the recombining binomial tree
with u/d/p and backward induction; convergence of the binomial price to
Black–Scholes as steps grow; and the first-step delta hedge verified state
by state, with the American early-exercise premium. Foundation and Advanced
paths; Advanced adds the replication derivation, a CLT convergence proof
sketch, and completeness/optimal-stopping in the finite market.

Source PDF: genuine journal copy preserved locally as
`cox-ross-rubinstein-1979.pdf` (35 pages, printed pp. 229–263),
SHA-256 `58f8d085611c62454bc5d6a2a7626d292b41d1dabbb5dff693ac502332e6cf43`.
Excluded from the public build; see `docs/paper-analysis.md`.

Run: `npm run dev --workspace papers/cox-ross-rubinstein-1979` (port 5185).
Tests: `npm run test --workspace papers/cox-ross-rubinstein-1979`.
