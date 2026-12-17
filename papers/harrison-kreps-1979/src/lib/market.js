// Educational reconstruction of Harrison & Kreps (1979), the first
// fundamental theorem of asset pricing, in a three-state one-period market.
// The paper works in a general multiperiod setting; this finite model is the
// exact linear-algebra shadow of its theorem: no arbitrage holds if and only
// if an equivalent martingale measure Q (Q ~ P, every state probability
// strictly positive) prices the traded assets.
//
// Market: a bond paying 1 in every state (price 1/(1+rate)) and a stock with
// payoffs [up, middle, down] (strictly decreasing) and a variable price S0.
// A martingale measure is q >= 0, sum q = 1, E_q[payoff] = S0*(1+rate).
// The feasible set is a segment inside the probability simplex when the
// forward price F = S0*(1+rate) lies strictly between the worst and best
// payoffs, a single corner point at either boundary (not equivalent), and
// empty outside — where an explicit arbitrage portfolio exists.

export const STATES = ["Up", "Middle", "Down"];
export const DEFAULT_PAYOFFS = [130, 105, 80];

const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;

export function buildMarket({ rate = 0.05, stockPrice = 100, stockPayoffs = DEFAULT_PAYOFFS } = {}) {
  if (!(rate > -1)) throw new RangeError("rate must exceed -100%");
  if (!Array.isArray(stockPayoffs) || stockPayoffs.length !== 3 ||
      !(stockPayoffs[0] > stockPayoffs[1] && stockPayoffs[1] > stockPayoffs[2])) {
    throw new RangeError("stockPayoffs must be three strictly decreasing numbers");
  }
  const bondPrice = 1 / (1 + rate);
  return {
    rate,
    bondPrice,
    stockPrice,
    stockPayoffs: [...stockPayoffs],
    forwardPrice: stockPrice * (1 + rate),
    // No-arbitrage price bounds: discounted worst / best payoff. The bounds
    // themselves are arbitrage (weakly); the open interval is arbitrage-free.
    priceBounds: {
      low: stockPayoffs[2] * bondPrice,
      high: stockPayoffs[0] * bondPrice,
    },
  };
}

// Vertices of { q >= 0 : sum q = 1, E_q[payoff] = forwardPrice }.
// Pin one state probability to zero and solve the remaining 2x2 system.
export function feasibleMeasures(market) {
  const { stockPayoffs: p, forwardPrice: F } = market;
  const vertices = [];
  for (let zero = 0; zero < 3; zero++) {
    const keep = [0, 1, 2].filter(i => i !== zero);
    const [i, j] = keep;
    const det = p[j] - p[i]; // equations: q_i + q_j = 1, p_i q_i + p_j q_j = F
    if (near(det, 0, 1e-12)) continue;
    const qj = (F - p[i]) / det;
    const qi = 1 - qj;
    const q = [0, 0, 0];
    q[i] = qi; q[j] = qj;
    if (q.every(v => v >= -1e-9) &&
        !vertices.some(v => v.every((x, k) => near(x, q[k], 1e-9)))) {
      vertices.push(q.map(v => (Math.abs(v) < 1e-12 ? 0 : v)));
    }
  }
  const exists = vertices.length > 0;
  // An equivalent measure needs every q_s > 0. With three distinct payoffs
  // that happens exactly when F is strictly inside (worst, best): then the
  // segment's interior points are strictly positive. At a boundary the only
  // feasible q is a corner point mass — a martingale measure, but not
  // equivalent to P, and the market admits a (weak) arbitrage.
  const equivalentExists = F > p[2] + 1e-9 && F < p[0] - 1e-9;
  const status = equivalentExists ? "no-arbitrage"
    : exists ? "boundary"
    : F > p[0] ? "arbitrage-high" : "arbitrage-low";
  // A representative measure: midpoint of the segment (strictly positive
  // exactly in the no-arbitrage case), or the single vertex.
  const representative = !exists ? null
    : vertices.length === 1 ? vertices[0]
    : vertices[0].map((v, k) => (v + vertices[1][k]) / 2);
  return { vertices, exists, equivalentExists, status, representative };
}

// State prices psi_s = bondPrice * q_s: the separating hyperplane. Every
// traded price is sum_s psi_s * payoff_s, and no-arbitrage is psi > 0.
export function statePrices(market) {
  const { representative } = feasibleMeasures(market);
  return representative ? representative.map(q => q * market.bondPrice) : null;
}

export function priceAt(q, payoff, bondPrice) {
  return bondPrice * payoff.reduce((s, x, i) => s + x * q[i], 0);
}

// Explicit zero-cost arbitrage when no equivalent measure exists.
// Too dear (F >= best payoff): short the stock, hold F bonds.
// Too cheap (F <= worst payoff): long the stock, short F bonds.
// Payoff is >= 0 in every state and > 0 in at least one (everywhere when
// strictly outside the bounds). Returns null in the no-arbitrage interior.
export function arbitragePortfolio(market) {
  const { stockPrice, stockPayoffs: p, forwardPrice: F, bondPrice } = market;
  const { status } = feasibleMeasures(market);
  if (status === "no-arbitrage") return null;
  const dear = F >= p[0] - 1e-9;
  const stockUnits = dear ? -1 : 1;
  const bondUnits = dear ? F : -F;
  const cost = stockUnits * stockPrice + bondUnits * bondPrice;
  const payoff = p.map(x => stockUnits * x + bondUnits);
  return {
    direction: dear ? "short-stock" : "long-stock",
    stockUnits,
    bondUnits,
    cost,
    payoff,
    minPayoff: Math.min(...payoff),
    maxPayoff: Math.max(...payoff),
    strict: payoff.every(x => x > 1e-9),
  };
}

// Multiperiod reading: the same one-period condition must hold at every
// node of the tree, conditional on the history that reaches it. A global
// equivalent martingale measure is assembled from the conditional ones, and
// the discounted price is then a martingale: S_t = E_Q[discounted S_{t+1} | F_t].
// This helper checks one node: payoffs next period, price at the node.
export function nodeCheck({ rate = 0.05, price, payoffs }) {
  const market = buildMarket({ rate, stockPrice: price, stockPayoffs: payoffs });
  const feasible = feasibleMeasures(market);
  return { market, ...feasible, arbitrage: arbitragePortfolio(market) };
}
