// Educational reconstruction of Artzner, Delbaen, Eber & Heath (1999),
// "Coherent Measures of Risk", Mathematical Finance 9(3), 203-228.
//
// Sign convention: the paper works with future net worth X and a risk
// measure rho(X) = extra cash that makes X acceptable. Here we work with
// the loss L = -X (r = 1), so rho is a capital number for a loss
// distribution: adding sure cash c lowers the loss to L - c and must lower
// rho by exactly c (translation invariance).

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

// A discrete loss distribution: [{ loss, prob }], merged and sorted.
export function normalizeDistribution(atoms) {
  const merged = new Map();
  for (const { loss, prob } of atoms) {
    if (!(prob > 0)) continue;
    const key = Math.round(loss * 1e10) / 1e10;
    merged.set(key, (merged.get(key) ?? 0) + prob);
  }
  const dist = [...merged.entries()]
    .map(([loss, prob]) => ({ loss, prob }))
    .sort((a, b) => a.loss - b.loss);
  const total = dist.reduce((s, a) => s + a.prob, 0);
  if (Math.abs(total - 1) > 1e-9) throw new Error(`probabilities sum to ${total}, not 1`);
  return dist;
}

// Two identical bonds/loans. Each defaults with probability p and then
// loses `loss`; otherwise it loses nothing. Default correlation `corr`
// sets the joint default probability p11 = p^2 + corr * p * (1 - p),
// clamped to the feasible range [max(0, 2p - 1), p] for Bernoulli risks.
export function twoBondModel({ p = 0.04, corr = 0, loss = 100 } = {}) {
  if (!(p > 0 && p < 1)) throw new Error("default probability must lie in (0, 1)");
  const p11 = clamp(p * p + corr * p * (1 - p), Math.max(0, 2 * p - 1), p);
  const p10 = p - p11; // exactly one of the two defaults, each way
  const p00 = 1 - 2 * p + p11;
  const effectiveCorr = (p11 - p * p) / (p * (1 - p));
  const single = normalizeDistribution([
    { loss: 0, prob: 1 - p },
    { loss, prob: p },
  ]);
  const combined = normalizeDistribution([
    { loss: 0, prob: p00 },
    { loss, prob: 2 * p10 },
    { loss: 2 * loss, prob: p11 },
  ]);
  return { p, corr, effectiveCorr, loss, p00, p10, p11, single, combined };
}

export function expectedLoss(dist) {
  return dist.reduce((s, a) => s + a.loss * a.prob, 0);
}

// Value at Risk at confidence alpha: the alpha-quantile of the loss,
// VaR_alpha = inf { l : P(L <= l) >= alpha }.
export function valueAtRisk(dist, alpha) {
  if (!(alpha > 0 && alpha < 1)) throw new Error("alpha must lie in (0, 1)");
  let cum = 0;
  for (const atom of dist) {
    cum += atom.prob;
    if (cum >= alpha - 1e-12) return atom.loss;
  }
  return dist.at(-1).loss;
}

// Expected Shortfall (the coherent tail mean):
//   ES_alpha = 1/(1-alpha) * integral_alpha^1 VaR_u du.
// The integral splits the atom straddling the quantile, which is exactly
// what the paper's tail conditional expectation fails to do on discrete
// distributions; ES here equals the paper's worst conditional expectation.
export function expectedShortfall(dist, alpha) {
  if (!(alpha > 0 && alpha < 1)) throw new Error("alpha must lie in (0, 1)");
  let cum = 0;
  let tailIntegral = 0;
  for (const atom of dist) {
    const start = cum;
    cum += atom.prob;
    const overlap = Math.max(0, cum - Math.max(start, alpha));
    tailIntegral += atom.loss * overlap;
  }
  return tailIntegral / (1 - alpha);
}

// Tail conditional expectation as defined in the paper (Definition 5.1):
// E[L | L >= VaR_alpha]. On atoms it can jump and need not be subadditive;
// kept here so the page and tests can show the distinction honestly.
export function tailConditionalExpectation(dist, alpha) {
  const varAlpha = valueAtRisk(dist, alpha);
  const tail = dist.filter(a => a.loss >= varAlpha - 1e-12);
  const mass = tail.reduce((s, a) => s + a.prob, 0);
  return tail.reduce((s, a) => s + a.loss * a.prob, 0) / mass;
}

export const MEASURES = {
  var: { label: "Value at Risk", fn: valueAtRisk },
  es: { label: "Expected Shortfall", fn: expectedShortfall },
  mean: { label: "Expected loss", fn: dist => expectedLoss(dist) },
  worst: { label: "Worst-case loss", fn: dist => dist.at(-1).loss },
};

export function riskOf(kind, dist, alpha) {
  const measure = MEASURES[kind];
  if (!measure) throw new Error(`unknown risk measure ${kind}`);
  return measure.fn(dist, alpha);
}

// Standalone vs combined capital for the two-bond model. A negative
// diversification benefit (combined > sum of standalones) is precisely a
// subadditivity failure: merging the books raises required capital.
export function capitalComparison(model, alpha) {
  const out = {};
  for (const kind of Object.keys(MEASURES)) {
    const single = riskOf(kind, model.single, alpha);
    const combined = riskOf(kind, model.combined, alpha);
    out[kind] = {
      single,
      sumSingles: 2 * single,
      combined,
      diversificationBenefit: 2 * single - combined,
      subadditiveHere: combined <= 2 * single + 1e-9,
    };
  }
  return out;
}

// --- Axiom checks on concrete distributions (loss convention) ----------
// Each returns the numbers behind one coherence axiom so the page can show
// its work rather than assert a tick.
export function axiomChecks(kind, model, alpha) {
  const rho = dist => riskOf(kind, dist, alpha);
  const cash = 25;
  const shifted = normalizeDistribution(
    model.combined.map(a => ({ loss: a.loss - cash, prob: a.prob })),
  );
  const doubled = normalizeDistribution(
    model.combined.map(a => ({ loss: 2 * a.loss, prob: a.prob })),
  );
  // A strictly better position: every loss halved (state by state <=).
  const improved = normalizeDistribution(
    model.combined.map(a => ({ loss: a.loss / 2, prob: a.prob })),
  );
  const comparison = capitalComparison(model, alpha)[kind];
  return {
    translation: {
      before: rho(model.combined),
      after: rho(shifted),
      cash,
      holds: Math.abs(rho(shifted) - (rho(model.combined) - cash)) < 1e-9,
    },
    subadditivity: {
      combined: comparison.combined,
      sumSingles: comparison.sumSingles,
      holds: comparison.subadditiveHere,
    },
    positiveHomogeneity: {
      single: rho(model.combined),
      doubled: rho(doubled),
      holds: Math.abs(rho(doubled) - 2 * rho(model.combined)) < 1e-9,
    },
    monotonicity: {
      original: rho(model.combined),
      improved: rho(improved),
      holds: rho(improved) <= rho(model.combined) + 1e-9,
    },
  };
}

// General coherence verdicts (theorems, not just this example). VaR is the
// odd one out: translation invariant, positively homogeneous and monotone,
// but not subadditive. Expected loss and worst case are coherent too —
// coherence alone does not make a measure informative about the tail.
export const COHERENCE = {
  var: { translation: true, subadditivity: false, positiveHomogeneity: true, monotonicity: true, coherent: false },
  es: { translation: true, subadditivity: true, positiveHomogeneity: true, monotonicity: true, coherent: true },
  mean: { translation: true, subadditivity: true, positiveHomogeneity: true, monotonicity: true, coherent: true },
  worst: { translation: true, subadditivity: true, positiveHomogeneity: true, monotonicity: true, coherent: true },
};

// Spectral view (Acerbi, after 1999): ES_alpha averages quantiles with
// weight 1/(1-alpha) on u in [alpha, 1] and 0 below. A spectral measure
// replaces that step by any non-decreasing weight function integrating to
// 1; VaR is the degenerate weight concentrated at a single u, which is
// why it can ignore everything beyond the quantile.
export function spectralWeightES(u, alpha) {
  return u >= alpha ? 1 / (1 - alpha) : 0;
}
