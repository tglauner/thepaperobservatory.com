# Paper analysis — Sharpe (1964)

## Citation (verified)
William F. Sharpe, "Capital Asset Prices: A Theory of Market Equilibrium
under Conditions of Risk", *The Journal of Finance* 19(3), September 1964,
pp. 425–442. DOI 10.1111/j.1540-6261.1964.tb02865.x.
Verified Dec 16, 2026: journal/volume/issue/pages/DOI agree across the DOI
record as cited in reference listings (Wikipedia CAPM and Sharpe pages,
Mendeley catalogue) and the JSTOR cover sheet of the obtained PDF
(stable URL http://www.jstor.org/stable/2977928, "Vol. 19, No. 3 (Sep.,
1964), pp. 425-442", Wiley for the American Finance Association).

## Source acquisition — genuine PDF obtained
Free copy found via web search at a University of Washington course archive
(uw-s3-cdn.s3.us-west-2.amazonaws.com, "Sharpe-1964-Capital-Asset-Prices-
seminal-article.pdf"). Downloaded and verified by text extraction: JSTOR
cover sheet (p. 1), then the article itself, VOL. XIX SEPTEMBER 1964 No. 3,
printed pp. 425–442, ending on printed p. 442. Physical pages: 19
(1 cover + 18 printed). File size 996,687 bytes.
SHA-256: 2ccd512e9566eeb9f3cae32ae91237fcfcc6f26fafb6d6289de9e19a20f09732.
Preserved byte-for-byte as `papers/sharpe-1964/sharpe-1964.pdf` (local only,
excluded from public build / redistribution not licensed); public source
link is the DOI. Catalog registration (shared/catalog.js) is the parent
agent's step — not edited here, per task scope.

## Core claim
Markowitz mean-variance selection + risk-free borrowing/lending ⇒ all
investors hold the same tangency portfolio, which in equilibrium is the
market portfolio; efficient portfolios lie on the capital market line
(price of time + price of risk). Each asset's risk splits into systematic
(responsiveness to the market) and unsystematic (diversifiable) parts;
prices adjust until expected return is linear in responsiveness:
E[R_i] = R_f + β_i(E[R_m] − R_f), β_i = Cov(R_i,R_m)/Var(R_m). (Sharpe's
notation differs — E_R, P for the pure rate, B for responsiveness — the
modern beta form is used on the page and labelled as modern notation in
the reading guide.)

## Exhibit reconstruction (labelled as such on the page)
1. Security market line with beta (−0.5…2.5), market-premium, R_f and
   alpha sliders; alpha drawn as the vertical distance from the line;
   equilibrium story = bidding/selling until alpha is competed away.
2. Variance decomposition Var = β²σ_m² + σ_e² (systematic share = R²,
   implied correlation ρ = βσ_m/σ_i), plus equal-weight diversification:
   idiosyncratic variance σ_e²/N, systematic floor |β|σ_m.
3. Six illustrative assets (preset betas/alphas, labelled illustrative,
   incl. market β=1 α=0 and a negative-beta hedge) priced at current
   R_f/premium; alpha column as pricing errors.
Advanced: tangency derivation, first-order condition
E[R_i]−R_f = λCov(R_i,R_m), λ = premium/Var(R_m), CML vs SML, market-model
regression form, assumptions list, Roll (1977) critique (unobservable
market portfolio; tests are joint tests of model + proxy efficiency).
All numbers recomputed by `src/lib/capm.js`, asserted in
`tests/math.test.js` (14 tests).

## Limits
One-period equilibrium reconstruction, not an empirical test; sample assets
and alphas are invented for illustration and labelled; no claim that CAPM
holds in data — anomalies and Roll's critique are stated on the page.
