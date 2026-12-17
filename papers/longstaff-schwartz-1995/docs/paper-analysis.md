# Paper analysis — Longstaff & Schwartz (1995)

## Citation (verified)
Francis A. Longstaff & Eduardo S. Schwartz, "A Simple Approach to Valuing
Risky Fixed and Floating Rate Debt", *The Journal of Finance* 50(3), July
1995, pp. 789–819. DOI: 10.1111/j.1540-6261.1995.tb04037.x. Verified Dec 14,
2026 against the Wiley article page, the Journal of Finance issue page, and
the obtained full text.

## Source acquisition
Free copy obtained Dec 14, 2026: JSTOR scan hosted at repec.udesa.edu.ar
(stable URL http://www.jstor.org/stable/2329288). 32 physical pages (cover
sheet + printed 789–819). SHA-256
1303b72d33d71c5971ea93f9bdc6f2b8d82db1d84f7f5129983ff6078543cd81.
PDF kept local in the paper folder; gitignored, never redistributed.

## Model in the paper
Black & Cox barrier default + Vasicek short rate correlated (ρ) with firm
value + writedown w for deviations from absolute priority. Closed forms for
fixed and floating risky debt. Key comparative statics used in the labs:
spread falls as r rises (drift away from barrier); spread widens as ρ rises
(+27bp at 8y for ρ −0.5→+0.5 in their example); risky duration < risk-free,
ρ-dependent, can go negative near the barrier; Moody's spreads negatively
related to rates.

## Reconstruction (labelled in the exhibit)
First-passage survival for ln(V/K) with mean-reverting average rate and a
correlation-adjusted effective volatility calibrated so the ρ swing at 8y is
≈24bp, close to the paper's 27bp. Recovery paid at maturity. Not the paper's
closed form; comparative statics and tests pin the mechanisms.
