# Hull–White (2000) CDS source and exhibit contract

## Source

John Hull and Alan White, **Valuing Credit Default Swaps I: No Counterparty Default Risk**, *The Journal of Derivatives* 8(1), 2000, pp. 29–40. Working paper FIN-00-021, Joseph L. Rotman School of Management, University of Toronto, April 2000.

- Canonical source: https://archive.nyu.edu/handle/2451/26688
- Direct PDF: https://archive.nyu.edu/bitstream/2451/26688/2/FIN-00-021.pdf
- Original, unchanged local file: `FIN-00-021.pdf` (367,148 bytes).
- SHA-256: `901536438eee69aaa9fe20153447b71274429fd8b612d53bf17ea3e5b16610ed`.
- 35 physical PDF pages. The working paper is internally paginated 1–35 and the
  physical PDF page is the same number (the title page is page 1; there is no
  cover page). The journal version is a condensed 12 pages, pp. 29–40, so no
  fixed printed offset exists — none is invented. All references below use
  working-paper pages, which equal physical PDF pages.
- The full extracted text was read (1,361 lines), including the abstract, all
  equations, Tables 1–8 and Figures 1–2.
- Redistribution rights have not been established. The original remains
  ignored/private (`**/*.pdf` in the root `.gitignore`). No copy lives in
  `public/` or the assembled build; public links use the NYU archive handle and
  the direct archive PDF.

## Design decisions

| Decision | Record |
| --- | --- |
| Why this paper | The plain-vanilla CDS is the market-standard credit contract, and its price is a clean two-leg balance that is unusually clear under manipulation: move the hazard rate and watch the par spread rebalance the legs; change only the recovery assumption and watch the implied default probability move the other way while the spread barely budges. |
| Reader task | Balance the two legs to find the par spread; fix a bond price and vary the recovery assumption; rebuild the paper's $100m worked example in dollars. |
| Central visual | Par-spread curve against the hazard rate with the λ(1 − R) approximation; recovery panel with hazard, vanilla spread and binary spread on one axis; cash-flow table for the worked deal. Teal marks the mechanism; rust and dashes distinguish approximations and the binary contract. |
| Foundation | Plain-language insurance intuition, live dollar values, assumptions, three labs and one knowledge check. |
| Advanced | Equation (9) and the equation (12) shortcut with the recomputed Case A numbers; the zero-coupon extraction formula and the yield bounds of equations (7)–(8); what the worked example leaves out; the companion paper and later reduced-form work. |
| Mobile/accessibility | Responsive SVG plus live HTML values; native labeled sliders; keyboard focus; reduced motion; separate local-storage namespace with fallback. |
| Growth path | Publisher courses from the site suggestion: XVA Essentials is the direct link in the suggestion email; the site configuration maps this paper to the rates course (Mastering Interest Rate Derivatives) until a course mapping for XVA exists — the parent registers the mapping and must not invent a course key. VaR promotions remain excluded. |
| Related exhibit | Black–Scholes supplies the replication/no-arbitrage tradition this paper's Section 2 argument belongs to; the companion paper (Hull & White 2000 II, counterparty risk and default correlation) is the natural next exhibit. |

Local build only, in this run, by a Muse subagent (model unattested — see
`docs/generation.json`). No cloud CI, PR, publication or paid model API call is
claimed. The catalog registration, site-config mapping, collection card and
workspace test entry are the parent's work and are not in this folder.

## Claim-to-page evidence

Working-paper pages = physical PDF pages. The journal version (pp. 29–40) is
condensed and does not map by a fixed offset.

| Claim used | Working-paper page(s) | Exhibit treatment |
| --- | --- | --- |
| CDS mechanics: reference entity, reference obligation, notional, periodic premiums, final accrual, physical vs cash settlement | 3–4 | Deal lab; Foundation text; reading guide. |
| Worked example: 5-year, $100m notional, 90 bp, default Sep 1, 2003, $65m cash payoff at $35 bond value, ~$450,000 accrual | 3–4 | Deal lab defaults; exact arithmetic tested. |
| Variations: binary, basket, contingent, dynamic CDS | 4 | Named in Deal Advanced; binary priced in Recovery lab. |
| Default probabilities from bond prices: Treasury minus corporate = PV of cost of defaults | 5 | Recovery lab; Advanced extraction formula. |
| Zero-coupon example: 5% vs 5.5% yields, R = 0, p = 2.47% | 5 | Recovery lab fixed bond; exact reconstruction tested. |
| Claim = face value plus accrued interest is the best assumption | 5–6, 9–10 | Stated in analysis and Advanced; Case A uses it. |
| Payoff equation (1): L[1 − R − A(t)] | 6 | Balance lab sets A(t) = 0 and says so; Case A keeps A(t). |
| Discrete-time bootstrap, equations (2)–(4), inductive recovery of p | 6–8 | Reconstructed as Table 3; Advanced Case A. |
| q(t) vs hazard h(t); q constant on intervals; equation (6), Simpson's rule for β | 8–9 | Table 3 reconstruction uses Simpson's rule as the paper suggests. |
| Claim assumptions and value additivity | 9–10 | Noted in analysis; not separately visualized. |
| Tables 2–3: six BBB-like bonds, densities under both claim assumptions | 10, 27–28 | Recomputed from Table 2 inputs; agreement recorded below. |
| Yield bounds, equations (7)–(8); 20-year 7% bond yield between 6.50% and 9.57% at R = 30% | 11–12 | Named in Recovery Advanced; the 6.50–9.57% bound is quoted in the analysis, not recomputed. |
| Valuation, equation (9); Case A 5-year spread 1.944% | 13–14 | Balance lab is equation (9) with A(t) = 0; Case A recomputed in Advanced. |
| No-arbitrage argument s ≈ y − x; idealized CDS; equations (10)–(12); Case A shortcut 1.945% | 15–17 | Equation (12) recomputed; shortcut limits discussed. |
| Cases B (non-flat curve, s = 2.071%), C (non-par bonds, s = 1.990%), D (high yields, shortcut 40% vs true 29.98%) | 17–18 | Case D quoted in Balance Advanced as the shortcut's failure mode; B and C quoted in analysis, not recomputed. |
| Recovery sensitivity, Figure 1: vanilla spread fairly flat for R in 0–50% | 19 | Recovery lab core result. |
| Binary CDS spread heavily recovery-dependent, Figure 2 | 20 | Binary curve in the Recovery lab chart. |
| Independence assumptions and their partial offsets; Moody's correlations | 20–21 | Named in the beyond-the-paper Advanced section. |
| Ashland Inc. application, Tables 5–8: equation (12) improves on the naive yield spread; 20-year estimate overshoots because the long end slopes down | 22–23, 30–33 | Described in the evidence section; spreads are quoted from the paper, not recomputed (the full Tables 5–6 bootstrap was not rebuilt). |
| Conclusions: two-step procedure; vanilla insensitive, binary not | 24 | Evidence section summary. |
| Moody's recovery rates by seniority, Table 1 (senior unsecured 48.84%) | 8, 26 | The 48.84% figure is the Ashland recovery assumption; quoted in analysis only. |

## Numerical/model contract

Interactive model (Balance and Recovery labs): constant hazard rate λ, flat
continuously compounded risk-free rate r, constant expected recovery R,
maturity T, premium frequency 4 per year with accrual on default.

```
survival to t:            exp(-λ t)
protection leg PV:        (1 - R) λ (1 - exp(-(r+λ) T)) / (r+λ)     [per unit notional]
risky annuity:            Σ dt·exp(-(r+λ) t_i) + accrual integrals   [per $1/year premium]
par spread s:             protection leg / risky annuity
binary spread:            same denominator, payoff 1 instead of (1 - R)
```

Defaults: λ = 2.7%/year, R = 30%, T = 5 years, r = 5%. At defaults the par
spread is 190.2 bp, the protection leg is $7.84 per $100 notional, the risky
annuity is 4.1241, survival is 87.4%. Defaults were chosen so the spread sits
near the paper's Case A value of 194.4 bp. UI ranges: λ 0–10%, R 0–80%,
T 0.25–10 years, r 0–10%. The numerical API also accepts negative rates and
frequencies 1, 2, 4 and 12; maturity must be a whole number of payment periods.

Recovery lab: the bond is fixed at the paper's p. 5 example (5-year zero-coupon,
Treasury yield 5%, corporate yield 5.5%, continuous compounding, face $100).
The implied hazard is λ = −ln(1 − p)/5 with p = (G − B)/((1 − R)·G). UI range
for the assumed recovery is 0–80%; the library accepts up to 95% and rejects
a recovery that would need a default probability of 1.

Deal lab: annual premiums from March 1, 2000, five-year swap, default at the
slider's date, cash settlement. Defaults reproduce the paper exactly: $100m
notional, 90 bp, default after 3.5 years, bond worth $35 → $900,000/year,
$2,700,000 premiums, $450,000 accrual, $65,000,000 payoff.

## Reconstruction status and verification

All diagrams, spreads and cash flows are new educational reconstructions. No
source figure's coordinates are presented as observed market data. No current
market prices, forecasts or investment recommendations are used. Synthetic and
reconstructed numbers are labelled at their point of use.

Reconstructed and tested against the paper:

- Zero-coupon example (p. 5): G = 77.8801, B = 75.9572, PV cost of defaults
  1.9229, p = 2.469% (paper: 2.47%).
- Table 3, claim = no-default value: 0.0220, 0.0245, 0.0269, 0.0292, 0.0315,
  0.0295 — exact to the paper's four decimals.
- Table 3, claim = face value plus accrued interest: 0.0220, 0.0242, 0.0264,
  0.0285, 0.0306, 0.0280 against the paper's 0.0219, 0.0242, 0.0264, 0.0285,
  0.0305, 0.0279 — agreement within 0.0001 (the paper's own rounding). The
  paper does not state its integration grid for β; Simpson's rule with 2,000
  subintervals was used here, as the paper suggests (p. 9).
- Case A, equation (9): 1.9450% against the paper's 1.944%. Using the paper's
  printed four-decimal densities instead gives 1.9433%, so the 0.1 bp gap is
  consistent with the paper's rounding of Table 3. Tested within 2 bp.
- Equation (12): 1.9445% against the paper's 1.945%.
- Worked example: $900,000/year, $2,700,000 premiums, $450,000 accrual,
  $65,000,000 payoff — exact.
- Recovery insensitivity: with the p. 5 bond held fixed, R = 0% → λ = 0.500%,
  spread 50.3 bp; R = 30% → λ = 0.718%, spread 50.6 bp; R = 50% → λ = 1.013%,
  spread 51.0 bp. The hazard doubles while the spread moves 1.4%.
- Binary contrast: at R = 50% the binary spread is about twice its R = 0
  value (50.3 → 101.9 bp) while the vanilla spread moves 50.3 → 51.0 bp.

Analytical checks in the tests: par-spread identity (spread × risky annuity =
protection leg) over a parameter grid; flat-curve limit spread ≈ λ(1 − R)
within 2%; limiting cases λ = 0, R = 1, short maturity; survival
exp(−λT); invalid inputs rejected.

Ambiguities and limits, stated rather than guessed:

- The paper's Table 3 face-plus-accrued densities differ from the recomputation
  by at most 0.0001; the cause (integration grid or intermediate rounding) is
  not stated in the paper and was not forced to match.
- The interactive model sets accrued interest on the reference obligation
  A(t) = 0, a simplification against the paper's equation (1). The Case A
  reconstruction keeps A(t) and is the only place the paper's 1.944% is claimed.
- The journal version (pp. 29–40) is condensed relative to the working paper;
  no printed offset is invented, and all page references are working-paper pages.
- The Ashland application (Section 3, Tables 5–8) is described, not recomputed:
  rebuilding it needs the full Tables 5–6 bootstrap, which was out of scope for
  this build. The equation (12) improvement claim is the paper's, quoted as such.
- The 6.50–9.57% yield bound (p. 11) and the Case B/C/D spreads (pp. 17–18)
  are quoted from the paper, not recomputed, except for the equation (12)
  arithmetic of Case A.
- The recovery lab's binary curve uses the zero-coupon bond-implied hazard; the
  paper's Figure 2 uses the Table 3 densities of Cases A–C. The comparison is
  qualitative (both show the binary spread rising steeply with R), and the lab
  says so.

Run the paper's math tests with `npm run test --workspace papers/hull-white-2000-cds`.
Root `npm test` and `npm run build` (parent's run, after registration) cover the
whole collection. Browser verification — sliders, recovery inversion, reset,
Foundation/Advanced, quiz, keyboard focus, narrow layout, source routes and
library regressions — was not run in this build: no local React install was
available (see `docs/generation.json`), so the exhibit has not been rendered in
a browser yet. That check is outstanding and belongs to the parent's verification
pass after registration.
