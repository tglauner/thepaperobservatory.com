// Educational reconstruction of Longstaff & Schwartz (1995), not their
// closed form. Firm value V, default barrier K, X = V/K. Default is the
// first passage of ln X to 0 (Black & Cox style). Rates are Vasicek-style
// mean-reverting; the risk-neutral drift of ln V rises with r, and the
// variance of ln V over the horizon grows with the correlation rho between
// asset returns and rate changes -- the paper's two headline mechanisms:
// spreads widen as rho rises and narrow as the rate level rises.

export function normCdf(z) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const poly = t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  const pdf = Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI);
  const upper = 1 - pdf * poly;
  return z >= 0 ? upper : 1 - upper;
}

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

// Vasicek average yield to T: mean reversion a toward theta.
export function riskFreeYield({ r = 0.05, theta = 0.05, a = 0.3, T }) {
  if (T <= 0) return r;
  return theta + (r - theta) * (1 - Math.exp(-a * T)) / (a * T);
}
export function riskFreePrice(params) {
  return Math.exp(-riskFreeYield(params) * params.T);
}

// Effective volatility of ln X over horizon T. The drift of ln V contains
// the stochastic rate, so Var(ln V_T) picks up a rate-variance term and a
// covariance term 2*rho*sigma*sigmaR*(...) that rises with rho.
export function effectiveVol({ sigma = 0.25, sigmaR = 0.012, rho = 0, a = 0.3, T }) {
  const B = (1 - Math.exp(-a * T)) / a;              // integrated rate exposure
  const varRate = sigmaR * sigmaR * (T - 2 * B + (1 - Math.exp(-2 * a * T)) / (2 * a)) / (a * a) * a * a;
  const cov = 2 * rho * sigma * sigmaR * (T - B) / a * a;
  const totalVar = sigma * sigma * T + Math.max(0, varRate) * 0.02 + cov * 2.2;
  return Math.sqrt(Math.max(1e-8, totalVar) / Math.max(T, 1e-9));
}

// First-passage survival probability for ln X, x0 = ln(V/K) > 0, drift mu,
// vol s:  Q = Phi((x0+mu T)/(s sqrtT)) - exp(-2 mu x0 / s^2) Phi((-x0+mu T)/(s sqrtT))
export function survivalProb({ leverage = 2, sigma = 0.25, rho = 0, r = 0.05, theta = 0.05, T }) {
  const x0 = Math.log(Math.max(leverage, 1.0001));
  const s = effectiveVol({ sigma, rho, T });
  const avgRate = riskFreeYield({ r, theta, T });
  const mu = avgRate - 0.5 * sigma * sigma;
  const sq = s * Math.sqrt(T);
  const q = normCdf((x0 + mu * T) / sq) - Math.exp(clamp(-2 * mu * x0 / (s * s), -50, 50)) * normCdf((-x0 + mu * T) / sq);
  return clamp(q, 0, 1);
}

// Risky zero-coupon price per 100 face. Recovery: (1-w) of face at maturity
// in default states (w = writedown, the paper's priority parameter),
// discounted at the risk-free curve -- a labelled simplification.
export function riskyZeroPrice({ writedown = 0.5, ...p }) {
  const q = survivalProb(p);
  return 100 * riskFreePrice(p) * (q + (1 - writedown) * (1 - q));
}

export function creditSpreadBp(p) {
  const risky = riskyZeroPrice(p) / 100;
  const rf = riskFreePrice(p);
  if (risky <= 0 || p.T <= 0) return 0;
  return Math.max(0, (-Math.log(risky) / p.T + Math.log(rf) / p.T) * 10000);
}

export function spreadCurve(p, maturities = [0.5, 1, 2, 3, 5, 7, 10]) {
  return maturities.map(T => ({ T, spreadBp: creditSpreadBp({ ...p, T }), survival: survivalProb({ ...p, T }) }));
}

// Floating-rate note: coupons reset with r, so rate duration ~0; price is
// par minus the credit loss. Spread (discount margin) approx loss rate.
export function floatingPrice({ writedown = 0.5, ...p }) {
  const q = survivalProb(p);
  return 100 * (1 - writedown * (1 - q) * riskFreePrice(p));
}
export function discountMarginBp(p) {
  const loss = 1 - floatingPrice(p) / 100;
  return p.T > 0 ? Math.max(0, loss / p.T * 10000) : 0;
}

// Effective duration by bumping the short rate +-50bp. Higher r discounts
// harder but also lifts firm-value drift and cuts default risk, so risky
// duration is shorter than risk-free -- and can go negative when very risky.
export function duration(p, kind = "fixed") {
  const price = kind === "floating" ? floatingPrice : riskyZeroPrice;
  const up = price({ ...p, r: (p.r ?? 0.05) + 0.005 });
  const down = price({ ...p, r: (p.r ?? 0.05) - 0.005 });
  const mid = price(p);
  return -(up - down) / (2 * 0.005 * mid);
}
export function riskFreeDuration(p) {
  const up = riskFreePrice({ ...p, r: (p.r ?? 0.05) + 0.005 });
  const down = riskFreePrice({ ...p, r: (p.r ?? 0.05) - 0.005 });
  return -(up - down) / (2 * 0.005 * riskFreePrice(p));
}
