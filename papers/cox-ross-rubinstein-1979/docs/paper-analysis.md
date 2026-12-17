# Paper analysis — Cox, Ross & Rubinstein (1979)

## Citation (verified)
John C. Cox, Stephen A. Ross & Mark Rubinstein, "Option pricing: A simplified
approach", *Journal of Financial Economics* 7(3), September 1979, pp. 229–263.
DOI 10.1016/0304-405X(79)90015-1 (PII 0304-405X(79)90015-1, printed in the
source PDF's metadata). Verified Dec 16, 2026 against the journal PDF itself
(header: "Journal of Financial Economics 7 (1979) 229-263", received March
1979, revised July 1979), RePEc/IDEAS listing (vol. 7(3), pages 229-263,
September), and search records. The task's citation is confirmed exactly.

## Source acquisition — genuine PDF preserved
`cox-ross-rubinstein-1979.pdf` in this folder: 35 physical pages = printed
pp. 229–263, first page is p. 229 and last page is p. 263 (checked by text
extraction), 1,955,151 bytes,
SHA-256 `58f8d085611c62454bc5d6a2a7626d292b41d1dabbb5dff693ac502332e6cf43`.
Obtained from a Boston University-hosted copy of the journal scan; the
egress proxy truncated whole-file downloads, so it was reassembled from
verified HTTP range chunks totalling exactly the Content-Length, then
validated with pdfinfo/pdftotext. Local only — excluded from public Git/build
(availability is not a redistribution licence); the page links to the DOI.
Catalog registration (shared files) is the integrator's step, not done here:
use this hash as the genuine `sourceHash`, `sourcePages: 35`.

## Core claim
A discrete-time two-state model values options by elementary replication:
hold Δ shares plus cash, match the option in both states, and the price is
the portfolio cost — equivalently a discounted expectation under the
risk-neutral weight p = (e^{rΔt} − d)/(u − d), with the physical up
probability absent. With u = e^{σ√Δt}, d = 1/u and many steps, the price
converges to Black–Scholes; the tree also prices American options by
max(intrinsic, continuation) at each node. Closing line (p. 263): "the
simple two-state process is really the essential ingredient of option
pricing by arbitrage methods."

## Exhibit reconstruction (labelled as such on the page)
One parameter set (default S = K = 100, σ = 20%, r = 5%, T = 1) drives:
(1) recombining tree drawing (capped at 7 displayed steps; prices use the
full 1–200 step slider) with u/d/p readouts; (2) convergence chart of
European price vs steps (log scale) against the Black–Scholes limit
($10.4506 at defaults), showing the O(1/steps) parity sawtooth;
(3) first-step delta hedge (Δ shares + cash, verified in both states) and
American/European toggle with early-exercise premium and exercise-node
count. Advanced: replication derivation of p, CLT + uniform-integrability
convergence proof sketch, finite-market completeness (unique p per node)
and American pricing as discrete optimal stopping, including why the
non-dividend American call premium is zero. Math in `src/lib/binomial.js`
(Black–Scholes/normal-CDF adapted from `papers/black-scholes`), asserted in
`tests/math.test.js` (11 tests): convergence to Black–Scholes (call/put,
ITM/OTM/high-vol/long-dated, <2¢ at 500 steps), exact European put–call
parity, one-step replication in both states, American put premium > 0 deep
ITM, American call = European call, delta → N(d1), invalid/arbitrage
calibrations rejected.

## Limits
No dividends, constant σ and r, frictionless rebalancing — the paper's
setting, stated on the page. Tree drawing caps at 7 steps for legibility
(prices do not). Convergence chart is European-only (American has no
Black–Scholes closed-form limit to converge to).
