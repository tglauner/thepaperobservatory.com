// Pure CAPM mathematics for Sharpe (1964). All returns/volatilities are
// decimals (0.05 = 5%) unless a name says otherwise. No DOM, no React.

function finite(name, x) {
  if (!Number.isFinite(x)) throw new RangeError(`${name} must be finite`);
  return x;
}
function nonNegative(name, x) {
  finite(name, x);
  if (x < 0) throw new RangeError(`${name} must be >= 0`);
  return x;
}

/** Security market line: E[R_i] = R_f + beta_i * (E[R_m] - R_f). */
export function capmExpectedReturn(riskFree, beta, marketPremium) {
  finite("riskFree", riskFree); finite("beta", beta); finite("marketPremium", marketPremium);
  return riskFree + beta * marketPremium;
}

/** Alpha = observed (or forecast) return minus the CAPM-required return. */
export function alpha(observedReturn, riskFree, beta, marketPremium) {
  finite("observedReturn", observedReturn);
  return observedReturn - capmExpectedReturn(riskFree, beta, marketPremium);
}
export const pricingError = alpha;

/** beta_i = Cov(R_i, R_m) / Var(R_m). */
export function betaFromCovariance(covariance, marketVariance) {
  finite("covariance", covariance); finite("marketVariance", marketVariance);
  if (marketVariance <= 0) throw new RangeError("marketVariance must be > 0");
  return covariance / marketVariance;
}

/** beta_i = rho_im * sigma_i / sigma_m. */
export function betaFromCorrelation(correlation, assetVol, marketVol) {
  finite("correlation", correlation);
  if (correlation < -1 || correlation > 1) throw new RangeError("correlation must be in [-1, 1]");
  nonNegative("assetVol", assetVol);
  if (!(marketVol > 0)) throw new RangeError("marketVol must be > 0");
  return correlation * assetVol / marketVol;
}

/** Price of covariance risk: lambda = (E[R_m]-R_f)/Var(R_m), so that
 *  E[R_i]-R_f = lambda * Cov(R_i,R_m). */
export function priceOfCovarianceRisk(marketPremium, marketVariance) {
  finite("marketPremium", marketPremium);
  if (!(marketVariance > 0)) throw new RangeError("marketVariance must be > 0");
  return marketPremium / marketVariance;
}

/**
 * Single-index variance decomposition.
 * Var(R_i) = beta^2 Var(R_m)  [systematic]  +  Var(e_i)  [idiosyncratic],
 * with e_i uncorrelated with the market by construction of the projection.
 */
export function varianceDecomposition(beta, marketVol, idiosyncraticVol) {
  finite("beta", beta);
  nonNegative("marketVol", marketVol); nonNegative("idiosyncraticVol", idiosyncraticVol);
  const systematicVariance = beta * beta * marketVol * marketVol;
  const idiosyncraticVariance = idiosyncraticVol * idiosyncraticVol;
  const totalVariance = systematicVariance + idiosyncraticVariance;
  const totalVol = Math.sqrt(totalVariance);
  return {
    systematicVariance,
    idiosyncraticVariance,
    totalVariance,
    systematicVol: Math.abs(beta) * marketVol,
    totalVol,
    systematicShare: totalVariance === 0 ? 0 : systematicVariance / totalVariance,
    idiosyncraticShare: totalVariance === 0 ? 0 : idiosyncraticVariance / totalVariance,
    // R^2 of the market-model regression equals the systematic share.
    rSquared: totalVariance === 0 ? 0 : systematicVariance / totalVariance,
    correlation: totalVol === 0 ? 0 : beta * marketVol / totalVol,
    covariance: beta * marketVol * marketVol,
  };
}

/** Capital market line (efficient portfolios only): E[R_p] = R_f + Sharpe_m * sigma_p. */
export function marketSharpe(marketPremium, marketVol) {
  finite("marketPremium", marketPremium);
  if (!(marketVol > 0)) throw new RangeError("marketVol must be > 0");
  return marketPremium / marketVol;
}
export function capitalMarketLine(riskFree, marketPremium, marketVol, portfolioVol) {
  finite("riskFree", riskFree); nonNegative("portfolioVol", portfolioVol);
  return riskFree + marketSharpe(marketPremium, marketVol) * portfolioVol;
}

/** Points along the security market line for plotting. */
export function securityMarketLine(riskFree, marketPremium, betaMin = -0.5, betaMax = 2.5, steps = 60) {
  if (!(betaMax > betaMin) || !Number.isInteger(steps) || steps < 1) throw new RangeError("bad beta range");
  return Array.from({ length: steps + 1 }, (_, i) => {
    const beta = betaMin + (betaMax - betaMin) * i / steps;
    return { beta, expectedReturn: capmExpectedReturn(riskFree, beta, marketPremium) };
  });
}

export function portfolioBeta(weights, betas) {
  if (!Array.isArray(weights) || !Array.isArray(betas) || weights.length !== betas.length || !weights.length)
    throw new RangeError("weights and betas must be non-empty arrays of equal length");
  return weights.reduce((s, w, i) => s + finite("weight", w) * finite("beta", betas[i]), 0);
}

/**
 * Equal-weighted portfolio of N assets, each with the same beta and
 * idiosyncratic vol and mutually uncorrelated residuals: the idiosyncratic
 * variance falls as sigma_e^2 / N while the systematic part does not move.
 */
export function diversifiedVariance(beta, marketVol, idiosyncraticVol, n) {
  if (!Number.isInteger(n) || n < 1) throw new RangeError("n must be a positive integer");
  const d = varianceDecomposition(beta, marketVol, idiosyncraticVol);
  const idiosyncraticVariance = d.idiosyncraticVariance / n;
  const totalVariance = d.systematicVariance + idiosyncraticVariance;
  return { ...d, n, idiosyncraticVariance, totalVariance, totalVol: Math.sqrt(totalVariance),
    systematicShare: totalVariance === 0 ? 0 : d.systematicVariance / totalVariance };
}

/** OLS market model: excess_i = alpha + beta * excess_m + e. */
export function marketModelRegression(marketExcess, assetExcess) {
  if (!Array.isArray(marketExcess) || !Array.isArray(assetExcess) ||
      marketExcess.length !== assetExcess.length || marketExcess.length < 3)
    throw new RangeError("need paired series of length >= 3");
  const n = marketExcess.length;
  const mean = a => a.reduce((s, x) => s + finite("observation", x), 0) / n;
  const mx = mean(marketExcess), my = mean(assetExcess);
  let sxx = 0, sxy = 0, syy = 0;
  for (let i = 0; i < n; i++) {
    const dx = marketExcess[i] - mx, dy = assetExcess[i] - my;
    sxx += dx * dx; sxy += dx * dy; syy += dy * dy;
  }
  if (sxx === 0) throw new RangeError("market series has zero variance");
  const beta = sxy / sxx;
  const a = my - beta * mx;
  const residuals = assetExcess.map((y, i) => y - a - beta * marketExcess[i]);
  const residualVariance = residuals.reduce((s, e) => s + e * e, 0) / (n - 2);
  return { alpha: a, beta, residuals, residualVariance,
    rSquared: syy === 0 ? 0 : 1 - residuals.reduce((s, e) => s + e * e, 0) / syy };
}

/** Illustrative assets (labelled as such on the page): preset alpha is the
 *  vertical distance from the SML, in decimals. */
export const SAMPLE_ASSETS = [
  { name: "Defensive utility", beta: 0.45, idiosyncraticVol: 0.12, alpha: 0.004 },
  { name: "Consumer staple", beta: 0.75, idiosyncraticVol: 0.16, alpha: -0.006 },
  { name: "The market itself", beta: 1.0, idiosyncraticVol: 0.0, alpha: 0.0 },
  { name: "Industrial cyclical", beta: 1.25, idiosyncraticVol: 0.22, alpha: 0.009 },
  { name: "Aggressive growth", beta: 1.7, idiosyncraticVol: 0.34, alpha: -0.014 },
  { name: "Gold-like hedge", beta: -0.15, idiosyncraticVol: 0.18, alpha: 0.002 },
];

export function pricedAssets(riskFree, marketPremium, assets = SAMPLE_ASSETS) {
  return assets.map(a => {
    const required = capmExpectedReturn(riskFree, a.beta, marketPremium);
    return { ...a, requiredReturn: required, observedReturn: required + a.alpha,
      pricingError: alpha(required + a.alpha, riskFree, a.beta, marketPremium) };
  });
}
