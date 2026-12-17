// Merton (1974) structural model: one zero-coupon debt issue, face D, maturity T.
// Firm (asset) value V follows geometric Brownian motion with volatility sigma.
// At maturity equity gets max(V_T - D, 0) -- a call on the firm struck at D --
// and risky debt gets min(V_T, D) = D - max(D - V_T, 0): risk-free debt minus a
// default put. Pricing is Black-Scholes with spot V and strike D; the credit
// content is in the split of V, the spread, and the default probabilities.

const ROOT_TWO_PI = Math.sqrt(2 * Math.PI);

// Abramowitz-Stegun normal CDF; absolute CDF error below 7.5e-8.
export function normalCdf(x) {
  if (Number.isNaN(x)) throw new Error("Normal input must be a number.");
  if (x === Infinity) return 1;
  if (x === -Infinity) return 0;
  const z = Math.abs(x);
  const t = 1 / (1 + 0.2316419 * z);
  const tail = Math.exp(-z * z / 2) / ROOT_TWO_PI * t *
    (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x >= 0 ? 1 - tail : tail;
}

function bounded(name, value, min, max) {
  if (!Number.isFinite(value) || value < min || value > max)
    throw new Error(`${name} must be finite and between ${min} and ${max}.`);
}

function validate({ firmValue, face, rate, volatility, time, drift }) {
  bounded("Firm value", firmValue, 1e-8, 1e9);
  bounded("Debt face value", face, 1e-8, 1e9);
  bounded("Rate", rate, -1, 1);
  bounded("Volatility", volatility, 0, 3);
  bounded("Time", time, 0, 100);
  if (drift !== undefined) bounded("Drift", drift, -1, 1);
}

// Payoffs at maturity for a given terminal firm value.
export function payoffAtMaturity(terminalValue, face) {
  bounded("Terminal firm value", terminalValue, 0, 1e12);
  bounded("Debt face value", face, 1e-8, 1e9);
  return {
    equity: Math.max(terminalValue - face, 0),
    debt: Math.min(terminalValue, face),
  };
}

export function merton(parameters) {
  validate(parameters);
  const { firmValue: V, face: D, rate: r, volatility: sigma, time: T } = parameters;
  const drift = parameters.drift ?? r; // physical drift mu; defaults to risk-neutral
  const riskFreeDebt = D * Math.exp(-r * T);
  // Merton's quasi-debt ratio d = D e^{-rT} / V: discounted leverage.
  const quasiDebtRatio = riskFreeDebt / V;

  let equity, d1 = null, d2 = null;
  if (T === 0 || sigma === 0) {
    equity = Math.max(V - riskFreeDebt, 0);
  } else {
    const rootT = Math.sqrt(T);
    // d1 = [-ln d + sigma^2 T / 2] / (sigma sqrt(T)), d2 = d1 - sigma sqrt(T).
    d1 = (-Math.log(quasiDebtRatio) + 0.5 * sigma * sigma * T) / (sigma * rootT);
    d2 = d1 - sigma * rootT;
    equity = V * normalCdf(d1) - riskFreeDebt * normalCdf(d2);
  }
  equity = Math.min(Math.max(equity, 0), V);
  const debt = V - equity; // balance-sheet identity, exact by construction
  const defaultPut = riskFreeDebt - debt;
  // Continuously compounded yield on risky debt and its spread over r.
  // debt > 0 whenever V > 0 in the diffusion model; guard the degenerate case.
  const spread = T > 0 && debt > 0 ? Math.max(0, -Math.log(debt / riskFreeDebt) / T) : 0;

  // Default at maturity: V_T < D. Risk-neutral PD = N(-d2). Physical PD uses
  // the real-world drift mu in place of r; distance-to-default is its z-score.
  let pdRiskNeutral, pdPhysical, distanceToDefault;
  if (T === 0 || sigma === 0) {
    const defaulted = V < riskFreeDebt ? 1 : 0;
    pdRiskNeutral = defaulted;
    pdPhysical = V * Math.exp(drift * T) < D ? 1 : 0;
    distanceToDefault = pdPhysical === 1 ? -Infinity : Infinity;
  } else {
    pdRiskNeutral = normalCdf(-d2);
    distanceToDefault =
      (Math.log(V / D) + (drift - 0.5 * sigma * sigma) * T) / (sigma * Math.sqrt(T));
    pdPhysical = normalCdf(-distanceToDefault);
  }

  return {
    firmValue: V, face: D, rate: r, volatility: sigma, time: T, drift,
    equity, debt, riskFreeDebt, defaultPut,
    quasiDebtRatio,
    leverage: D / V,
    d1, d2,
    spread,
    yield: r + spread,
    pdRiskNeutral,
    pdPhysical,
    distanceToDefault,
    // Expected recovery fraction of face, risk-neutral, conditional on default:
    // E_Q[V_T | V_T < D] / D. Null when default has (numerically) zero mass.
    recoveryRate: pdRiskNeutral > 1e-12
      ? Math.min(1, (V * Math.exp(r * T) * normalCdf(-d1)) / (D * pdRiskNeutral))
      : null,
  };
}

// Credit-spread term structure: same firm, debt of each maturity.
export function spreadCurve(parameters, maturities) {
  if (!Array.isArray(maturities) || maturities.length === 0)
    throw new Error("Maturities must be a non-empty array.");
  return maturities.map(time => {
    const row = merton({ ...parameters, time });
    return { time, spread: row.spread, debt: row.debt, riskFreeDebt: row.riskFreeDebt,
             pdRiskNeutral: row.pdRiskNeutral, quasiDebtRatio: row.quasiDebtRatio };
  });
}
