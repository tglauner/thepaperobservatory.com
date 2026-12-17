# Paper analysis — Merton (1974)

## Citation (verified)
Robert C. Merton, "On the Pricing of Corporate Debt: The Risk Structure of
Interest Rates", *The Journal of Finance* 29(2), May 1974, pp. 449–470.
DOI 10.1111/j.1540-6261.1974.tb03058.x; JSTOR stable 2978814
(doi:10.2307/2978814). Verified Dec 16, 2026 against multiple bibliographic
records (journal/JSTOR citation, RePEc-style listing via defaultrisk.com,
Wikipedia reference list, and several citing papers) — volume, issue, pages
and DOI all agree with the assignment.

## Source acquisition — unavailable, recorded honestly
The journal article is paywalled (Wiley/JSTOR). A defaultrisk.com listing
advertises a 22-page PDF but exposes no download URL to the tools available
in this run, and no other freely obtainable genuine copy was found. Therefore:
- No source PDF is preserved in this folder.
- `sourceHash` should be `null` with `sourceHashStatus: "unavailable"` in
  `shared/catalog.js` — never a placeholder hash.
- `sourcePages: 22` is the printed page count (449–470), `printedOffset: 448`.
If a genuine PDF is later supplied, compute the real SHA-256, set
`sourceHash`, drop the status field, and add a claim-to-page evidence map.

## Core claim
Structural credit model: firm value V diffuses (GBM, volatility σ); one
zero-coupon debt issue, face D, maturity T; default only at maturity if
V_T < D. Equity = call on the firm struck at D; risky debt = risk-free debt
minus a default put. Closed forms depend only on the quasi-debt ratio
d = D·e^{−rT}/V and σ²T. The spread over the risk-free rate — the risk
structure of interest rates — rises with leverage and volatility; its term
structure slopes up for safe firms, down for distressed firms, and humps in
between. The paper also covers coupon/callable debt; the exhibit implements
the discount-debt core and says so.

## Exhibit reconstruction (labelled as such on the page)
V = $100; sliders for face D ($20–160, leverage), σ (5–80%), T (0.25–15y),
r (0–10%), physical drift μ (−5–20%). Defaults D=70, σ=25%, T=5y, r=3%,
μ=8%: equity $43.96, risky debt $56.04, risk-free debt $60.25, default put
$4.21, spread 145 bp, distance to default 1.07σ, physical PD 14.1%,
risk-neutral PD 26.5%, endogenous recovery ≈74% of face. Spread curve at
D=70 humps (3 bp at 0.25y, 145 bp at 5y, 99 bp at 20y); D=40 rises
(0/20/38 bp at 1/5/10y); D=110 falls (4262 bp at 0.25y to 274 bp at 10y).
All numbers recomputed by `src/lib/merton.js` and asserted in
`tests/math.test.js` (13 tests): equity+debt=V on a grid, spread ≥ 0 and
inverts to the debt price, d1/d2 and factored debt/spread formulas, physical
vs risk-neutral PD, hump and slope regimes, limits (no leverage/volatility →
no spread; T=0 terminal split; long-T spread decay), rate effect, validation.

## Limits
Default only at maturity (Black & Cox 1976 barrier is the repair, noted
Advanced); single zero-coupon issue, no coupons/seniorities/covenants;
constant σ and r; no bankruptcy costs (recovery is the whole remaining firm);
diffusion implies near-zero short spreads for safe firms, counterfactually;
V and σ unobservable in practice (KMV inversion noted). No claim-to-page
evidence map is possible without the PDF; grounding is the verified citation
plus the standard published formulas, cross-checked in tests.
