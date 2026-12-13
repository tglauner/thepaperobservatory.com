// Educational reconstruction of Harrison & Pliska (1981), second fundamental
// theorem, in a three-state one-period market. The paper itself is continuous
// time; this finite model is the exact linear-algebra shadow of its theorem:
// a market is complete iff the equivalent martingale measure is unique.

export const STATES = ["Up", "Middle", "Down"];

// Solve A x = b for square A by Gaussian elimination with partial pivoting.
// Returns null when A is (numerically) singular.
export function solveLinear(A, b) {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r;
    if (Math.abs(M[pivot][col]) < 1e-12) return null;
    [M[col], M[pivot]] = [M[pivot], M[col]];
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = M[r][col] / M[col][col];
      for (let c = col; c <= n; c++) M[r][c] -= factor * M[col][c];
    }
  }
  return M.map((row, i) => row[n] / row[i]);
}

const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;

// The traded market. Bond pays 1 in every state; stock pays `stockPayoffs`;
// the optional third asset pays `extraPayoff` in the middle state only.
// Prices are today's; payoffs are at the horizon. Discounting is folded into
// the bond price: discounted payoff = payoff * bondPrice.
export function buildMarket({ rate = 0.05, stockPrice = 100, stockPayoffs = [130, 105, 80], includeExtra = false, extraPayoff = 10, extraPrice = null } = {}) {
  const bondPrice = 1 / (1 + rate);
  const assets = [
    { name: "Bond", price: bondPrice, payoff: [1, 1, 1] },
    { name: "Stock", price: stockPrice, payoff: [...stockPayoffs] },
  ];
  if (includeExtra) {
    // Default extra price is the one consistent with q = (0.35, 0.30, 0.35),
    // the interior martingale measure of the default stock (2a + b = 1).
    const price = extraPrice ?? extraPayoff * 0.30 * bondPrice;
    assets.push({ name: "Middle-state claim", price, payoff: [0, extraPayoff, 0] });
  }
  return { rate, bondPrice, assets };
}

// All equivalent martingale measures, as the vertices of the feasible set
// { q >= 0 : sum q = 1, E_q[discounted payoff] = price for every asset }.
// With 3 states the feasible set is a point, a segment, or empty (arbitrage).
export function martingaleMeasures(market) {
  const { bondPrice, assets } = market;
  // Equations in q: sum q = 1, and for each non-bond asset
  // sum_s q_s * payoff_s * bondPrice = price. (The bond equation is sum q = 1.)
  const equations = [[1, 1, 1]];
  const rhs = [1];
  for (const asset of assets.slice(1)) {
    equations.push(asset.payoff.map(p => p * bondPrice));
    rhs.push(asset.price);
  }
  const feasible = q => q && q.every(v => v >= -1e-9) &&
    equations.every((row, i) => near(row.reduce((s, v, j) => s + v * q[j], 0), rhs[i], 1e-7));
  const clean = q => q.map(v => (Math.abs(v) < 1e-12 ? 0 : v));
  const vertices = [];
  if (equations.length === 3) {
    const q = solveLinear(equations, rhs);
    if (feasible(q)) vertices.push(clean(q));
  } else {
    // Segment endpoints: pin one state probability to zero, solve the rest.
    for (let zero = 0; zero < 3; zero++) {
      const keep = [0, 1, 2].filter(i => i !== zero);
      const A = equations.map(row => keep.map(i => row[i]));
      const sol = solveLinear(A, rhs);
      if (!sol) continue;
      const q = [0, 0, 0];
      keep.forEach((state, i) => { q[state] = sol[i]; });
      if (feasible(q) && !vertices.some(v => v.every((x, i) => near(x, q[i], 1e-9)))) vertices.push(clean(q));
    }
  }
  return {
    vertices,
    exists: vertices.length > 0,
    unique: vertices.length === 1,
    complete: vertices.length === 1,
  };
}

export function claimPriceAt(q, payoff, bondPrice) {
  return bondPrice * payoff.reduce((s, p, i) => s + p * q[i], 0);
}

// No-arbitrage price interval for a claim: min/max discounted expectation
// over all martingale measures. A point interval = replicable claim.
export function claimPriceInterval(market, payoff) {
  const { vertices, exists, unique } = martingaleMeasures(market);
  if (!exists) return { exists: false, unique: false, low: null, high: null, prices: [] };
  const prices = vertices.map(q => claimPriceAt(q, payoff, market.bondPrice));
  return { exists: true, unique, low: Math.min(...prices), high: Math.max(...prices), prices };
}

// Replication holdings when the market is complete (3 independent assets):
// holdings x with sum_a x_a * payoff_a(state) = claim(state) in every state.
export function replicate(market, payoff) {
  if (market.assets.length !== 3) return null;
  const A = [0, 1, 2].map(state => market.assets.map(asset => asset.payoff[state]));
  const holdings = solveLinear(A, payoff);
  if (!holdings) return null;
  const cost = holdings.reduce((s, x, i) => s + x * market.assets[i].price, 0);
  const replicated = [0, 1, 2].map(state =>
    holdings.reduce((s, x, i) => s + x * market.assets[i].payoff[state], 0));
  return { holdings, cost, replicated };
}

export function callPayoff(strike, stockPayoffs = [130, 105, 80]) {
  return stockPayoffs.map(s => Math.max(s - strike, 0));
}
