# Paper analysis — Harrison & Kreps (1979)

## Citation (verified)
J. Michael Harrison & David M. Kreps, "Martingales and arbitrage in
multiperiod securities markets", *Journal of Economic Theory* 20(3), 1979,
pp. 381–408. DOI: 10.1016/0022-0531(79)90043-7.
Verified Dec 16, 2026 via web search against: the ScienceDirect first-page
PDF (journal header "JOURNAL OF ECONOMIC THEORY 20, 381-408 (1979)", authors,
Stanford GSB affiliation, received May 24 1978 / revised Feb 9 1979), the
Stanford Graduate School of Business publication listing (1979, Vol. 20,
Issue 3, pp. 381–408), and multiple secondary citations carrying the same DOI.

## Source acquisition — unavailable, recorded honestly
No free full copy was found: the journal article is paywalled on
ScienceDirect and only the publisher's first-page preview is public; no
author-posted or working-paper PDF surfaced in search. Therefore:
- No source PDF is preserved in this folder (a first-page preview is not the
  paper, and hashing it would be a false source hash).
- `sourceHash` should be recorded `null` with
  `sourceHashStatus: "unavailable"` at registration — never a placeholder.
- Printed page count is 28 (381–408), not a physical PDF page count.
If Tim later supplies the journal PDF, compute the real SHA-256, set
`sourceHash`, drop the status field, and add a claim-to-page evidence map.

## Core claim
First fundamental theorem of asset pricing: a viable price system (no
arbitrage plus mild regularity) in a multiperiod securities market exists
iff there is an equivalent martingale measure Q ~ P under which discounted
prices are martingales; marketed claims are then worth their discounted
Q-expectation. Proof via separating hyperplane / Hahn–Banach: strictly
positive state prices. Existence only — uniqueness/completeness is
Harrison & Pliska (1981), deliberately differentiated on the page.

## Exhibit reconstruction (labelled as such on the page)
Three-state one-period market, 5% rate, stock payoffs 130/105/80. Feasible
Q segment inside the probability simplex iff forward price F = 1.05·S0 lies
in the open interval (80, 130), i.e. S0 ∈ ($76.19, $123.81); at S0 = $100 the
segment runs from (1/2, 0, 1/2) to (0, 1, 0) and its interior points are
equivalent measures. At either bound only a corner point mass remains (not
equivalent; weak arbitrage). Outside, the set is empty and an explicit
zero-cost arbitrage is shown (e.g. S0 = $130: short stock, hold 136.50 bonds,
min payoff $6.50). Inside, strictly positive state prices ψ = q/1.05 are the
separating hyperplane. Experiment 03 repeats the test conditionally at a
second-period node (payoffs 140/120/100). All numbers recomputed by
`src/lib/market.js` and asserted in `tests/math.test.js`.

## Limits
Toy finite model, not the paper's general multiperiod setting; no
claim-to-page evidence map is possible without the PDF; abstract/intro-level
grounding plus the standard theorem statement. Advanced text flags the later
refinements (Kreps 1981 no-free-lunch; Delbaen–Schachermayer 1994 NFLVR) as
post-paper developments, not Harrison–Kreps claims. Shared-file registration
(catalog/site-config/collection) is intentionally not done in this folder;
`PaperContinuation` needs the catalog entry before the page renders end to end.
