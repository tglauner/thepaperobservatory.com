# Paper analysis — Artzner, Delbaen, Eber & Heath (1999)

## Citation (verified)
Philippe Artzner, Freddy Delbaen, Jean-Marc Eber & David Heath, "Coherent
Measures of Risk", *Mathematical Finance* 9(3), July 1999, pp. 203–228.
DOI 10.1111/1467-9965.00068. Verified Dec 16, 2026 against the Crossref
record for the DOI (volume 9, issue 3, pages 203-228, published-print
1999-07, authors and abstract matching) and the RePEc listing
(RePEc:bla:mathfi:v:9:y:1999:i:3:p:203-228).

## Source acquisition — genuine author preprint
Downloaded Dec 16, 2026 from Freddy Delbaen's ETH Zürich preprint page:
https://people.math.ethz.ch/~delbaen/ftp/preprints/CoherentMF.pdf
- Preserved byte for byte as `artzner-1999-coherent-risk.pdf` in this folder
  (gitignored via `**/*.pdf`; local only, excluded from public builds).
- SHA-256: `c401ba97ce2fe7e779ccf279942b310f9ecf32d30842f44f447de579b91b03a3`
- 255,099 bytes, 24 physical pages, A4. Title page dated July 22, 1998,
  affiliations Strasbourg / ETH Zürich / Société Générale / Carnegie Mellon;
  abstract and keywords match the journal version. It is the **preprint**,
  not the journal version (printed pp. 203–228 = 26 pages); page references
  in this analysis are to the preprint's printed pagination (1–24).

## Core claims (grounded in the preprint text)
- Acceptance sets first (Section 2.1–2.2): sets of acceptable future net
  worths, axioms including convexity and positive homogeneity (cone).
- Risk measure as minimum extra capital, invested in a reference
  instrument, that makes a position acceptable (Definition 2.2).
- Four axioms (Section 2.3, preprint pp. 5–7): translation invariance (T)
  ρ(X + α·r) = ρ(X) − α; subadditivity (S) ρ(X1+X2) ≤ ρ(X1)+ρ(X2), "a
  merger does not create extra risk"; positive homogeneity (PH);
  monotonicity (M). Definition 2.4: satisfying all four = coherent.
  (Relevance (R) is stated but is not part of coherence.)
- VaR satisfies T, PH, M but fails S (Section 3.3, pp. 12–14): two digital
  options with tail probabilities 0.8% each against 1% VaR; Albanese's
  example where diversifying into 100 bonds raises 5% VaR. Jointly normal
  risks are the exception where quantiles are subadditive.
- Dual representation (Proposition 4.1, p. 16): ρ coherent iff there is a
  family 𝒫 of probability measures ("generalized scenarios") with
  ρ(X) = sup{E_P[−X/r] : P ∈ 𝒫}. Scenario-based methods are universal.
- Tail conditional expectation (Definition 5.1) and worst conditional
  expectation (Definition 5.2, coherent); TCE ≤ WCE, with equality under
  regularity (Proposition 5.3, uniform P and distinct values). The page's
  ES is the quantile-integral form, equal to WCE, which splits atoms —
  raw TCE on the toy single bond returns the mean ($4), shown in tests.
- Spectral measures are **not** in the 1999 paper (Acerbi, later); the
  Advanced text labels them as a post-1999 refinement.

## Exhibit reconstruction (labelled as such on the page)
Two identical bonds, $100 loss on default, default probability p,
correlation ρ_corr via p11 = p² + ρ_corr·p(1−p) clamped to the Bernoulli
range. Loss convention L = −X, r = 1. Headline numbers at p = 4%,
independent, α = 95%: VaR single $0 (P(no default) = 96%), VaR combined
$100 (P(neither) = 92.16%), diversification benefit −$100. ES single $80
(= 0.04·100/0.05), ES combined $103.20
(= (0.0484·100 + 0.0016·200)/0.05), benefit +$56.80. All numbers computed
by `src/lib/risk.js` and asserted in `tests/math.test.js` (14 tests),
including ES subadditivity and ES ≥ VaR over the full slider grid, axiom
checks for ES/mean/worst-case, and VaR passing T/PH/M while failing S.

## Limits
Toy two-bond reconstruction, not the paper's digital-option or Albanese
numbers; preprint rather than journal pagination; spectral-measure and
Basel-ES remarks are later developments, flagged on the page.
