# Paper analysis — Vasicek (1977)

## Citation (verified)
Oldrich Vasicek, "An equilibrium characterization of the term structure",
*Journal of Financial Economics* 5(2), November 1977, pp. 177–188.
DOI: 10.1016/0304-405X(77)90016-2. Verified Dec 16, 2026 against the
RePEc/EconPapers record (vol. 5, issue 2, 177–188, ScienceDirect PII
0304-405X(77)90016-2) and the article PDF itself (journal header
"Journal of Financial Economics 5 (1977) 177-188", North-Holland).

## Source acquisition — genuine PDF obtained
A complete copy of the journal article was obtained from a public actuarial
archive (ressources-actuarielles.net, file Vasicek77.pdf) and preserved
byte-for-byte as `vasicek-1977.pdf` in this folder:
- 643,885 bytes, PDF 1.4, 12 physical pages = printed pp. 177–188 (no cover
  sheet, so physical page 1 is printed p. 177).
- SHA-256: `9bf2c60dec308cb6ef020700865ed5779c3d010d2258035f27ab0c4aa3aa08c0`.
- Redistribution: no licence established; local verification copy only,
  excluded from public Git/build output. Public page links the DOI.

## Core claims (with printed-page evidence)
- Assumptions A.1–A.3: spot rate is a diffusion; discount-bond price depends
  only on the spot rate over its term; market is efficient (abstract, p. 177;
  §2, pp. 178–180).
- Arbitrage argument: expected excess return on any bond is proportional to
  its standard deviation, ratio q(t,r) independent of maturity — the market
  price of risk (eqs. 13–14, p. 181). Term-structure PDE eq. 15 (p. 181),
  boundary P(s,s,r)=1 (eq. 16, p. 182), stochastic-integral representation
  eq. 18 (p. 182).
- Specific case (§5, pp. 184–188): constant q and OU spot rate
  dr = α(γ−r)dt + ρdz, α>0 (eq. 24, p. 185), explicitly an illustration, not
  claimed to be the best description. Conditional mean/variance eqs. 25–26
  (p. 185); bond price eq. 27 and long yield R(∞) = γ + ρq/α − ρ²/(2α²)
  eq. 28 (pp. 185–186); yield curve eq. 29 (p. 186) starting at r(t),
  approaching R(∞), monotonically increasing / humped / monotonically
  decreasing by the level of r(t) (pp. 186–187); liquidity/term premium
  eq. 31 (p. 187).

## Exhibit reconstruction (labelled as such on the page)
Modern notation κ=α, θ=γ, σ=ρ, λ=q, with λ signed as Vasicek's q: bond
expected excess return = λσB(τ), risk-neutral mean θ^Q = θ + λσ/κ (many
textbooks use the opposite sign for λ — stated on the page). Affine price
P = A(τ)e^(−B(τ)r), B(τ)=(1−e^(−κτ))/κ, log A = R(∞)(B−τ) − σ²B²/(4κ).
Shape thresholds derived from eq. 29: upward iff r ≤ R(∞) − σ²/(4κ²),
inverted iff r ≥ R(∞) + σ²/(2κ²) = θ + λσ/κ, humped between.
Seeded paths (mulberry32, seed 1977) use the exact Gaussian OU transition,
not Euler. Negative-rate probability from the Gaussian law: stationary
Φ(−θ/(σ/√(2κ))). Parameters illustrative, not calibrated.

Advanced material: exact transition density; B's Riccati equation
B′ = 1 − κB − ½βB² degenerating to linear at β=0 (constant σ), vs CIR's
quadratic term; equilibrium vs no-arbitrage — arbitrage forces λ common
across maturities but does not determine its level, and the model curve is
an output that does not fit today's traded curve (contrast Hull–White/HJM).

## Validation
`tests/math.test.js`: 15 tests — B(0)=0, B~τ short, B→1/κ, B and log A ODEs
by finite differences, P=1 at τ=0, yield→r and yield→R(∞), eq. 29 vs
−log P/τ, forwards integrate to −log P, shape classification and preset
behaviour, OU mean/variance/half-life, negative-rate probability, λ sign
effects, seeded-path reproducibility, input validation.

## Limits
Illustrative parameters; one-factor Gaussian model (negative rates possible,
curve shapes restricted to three); no empirical calibration; the exhibit's
λ/θ^Q language is the modern measure-change reading of Vasicek's q.
