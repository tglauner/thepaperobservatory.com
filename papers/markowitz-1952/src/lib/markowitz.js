// Educational reconstruction of Markowitz (1952), "Portfolio Selection".
//
// The paper's rule: expected return E is desirable, variance V undesirable.
// With weights X_i >= 0 (no short sales), sum X_i = 1, beliefs (mu_i) and
// covariances sigma_ij, a portfolio has
//   E = sum_i X_i mu_i,        V = sum_i sum_j X_i X_j sigma_ij = w' Sigma w.
// Efficient portfolios minimise V for their E (equivalently maximise E for
// their V). Markowitz traced that set geometrically for 3 and 4 securities;
// here the same set is computed exactly as a quadratic program. For three
// assets the long-only QP is solved by enumerating the support (the set of
// assets held): on a fixed support the KKT conditions are linear equations,
// so the optimum is found in closed form on each face of the simplex and the
// best feasible face wins. That is the modern algebraic form of the paper's
// "critical line" / corner-portfolio geometry.
//
// The tangency portfolio and two-fund separation with a risk-free asset are
// Tobin's (1958) later extension, not Markowitz (1952), and are labelled as
// such in the exhibit.

export const ASSETS = [
  { name: "Defensive", mu: 0.06 },
  { name: "Balanced", mu: 0.10 },
  { name: "Growth", mu: 0.14 },
];

// Gaussian elimination with partial pivoting; null when (near-)singular.
export function solveLinear(A, b) {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r;
    if (Math.abs(M[pivot][col]) < 1e-13) return null;
    [M[col], M[pivot]] = [M[pivot], M[col]];
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = M[r][col] / M[col][col];
      for (let c = col; c <= n; c++) M[r][c] -= factor * M[col][c];
    }
  }
  return M.map((row, i) => row[n] / row[i]);
}

export function invertMatrix(A) {
  const n = A.length;
  const cols = [];
  for (let j = 0; j < n; j++) {
    const e = Array.from({ length: n }, (_, i) => (i === j ? 1 : 0));
    const x = solveLinear(A, e);
    if (!x) return null;
    cols.push(x);
  }
  return A.map((_, i) => cols.map(col => col[i]));
}

const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const matVec = (A, x) => A.map(row => dot(row, x));

// Sigma_ij = rho_ij sigma_i sigma_j. `correlations` is [rho12, rho13, rho23]
// for three assets, or a full correlation matrix for general n.
export function covarianceMatrix(vols, correlations) {
  const n = vols.length;
  const rho = Array.isArray(correlations[0])
    ? correlations
    : (() => {
        const R = vols.map((_, i) => vols.map((_, j) => (i === j ? 1 : 0)));
        let k = 0;
        for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { R[i][j] = R[j][i] = correlations[k++]; }
        return R;
      })();
  return vols.map((vi, i) => vols.map((vj, j) => rho[i][j] * vi * vj));
}

export function correlationMatrix(vols, correlations) {
  const Sigma = covarianceMatrix(vols, correlations);
  return Sigma.map((row, i) => row.map((v, j) => v / (vols[i] * vols[j])));
}

// A correlation matrix is usable only if it is positive semidefinite:
// pairwise |rho| <= 1 is not enough for three assets. Cholesky with a small
// tolerance decides it (zero pivots allowed, negative pivots are not).
export function isPositiveSemidefinite(A, tol = 1e-10) {
  const n = A.length;
  const L = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let s = A[i][j] - dot(L[i].slice(0, j), L[j].slice(0, j));
      if (i === j) {
        if (s < -tol) return false;
        L[i][j] = Math.sqrt(Math.max(s, 0));
      } else {
        if (L[j][j] < 1e-12) { if (Math.abs(s) > 1e-8) return false; L[i][j] = 0; }
        else L[i][j] = s / L[j][j];
      }
    }
  }
  return true;
}

export function portfolioStats(weights, mu, Sigma) {
  const mean = dot(weights, mu);
  const variance = dot(weights, matVec(Sigma, weights));
  return { weights: [...weights], mean, variance, vol: Math.sqrt(Math.max(variance, 0)) };
}

// Markowitz's rejected rule: maximise expected return alone. The optimum is
// always a corner — everything in the single highest-mu asset — which is why
// the rule "never implies the superiority of diversification" (p. 79).
export function maxReturnPortfolio(mu) {
  const best = mu.indexOf(Math.max(...mu));
  const weights = mu.map((_, i) => (i === best ? 1 : 0));
  return { weights, mean: mu[best] };
}

// Equality-constrained QP on one support S:
//   min w' Sigma w  s.t.  sum w = 1 [, mu'w = target], w_i = 0 off S.
// KKT: 2 Sigma_SS w - lambda*1 - nu*mu_S = 0 on S. Returns weights over all
// assets plus the multipliers (lambda for the budget, nu for the target;
// nu is null when no target is imposed).
function solveOnSupport(mu, Sigma, support, target) {
  const m = support.length;
  if (m === 1) {
    if (target !== null && Math.abs(mu[support[0]] - target) > 1e-9) return null;
    const weights = mu.map(() => 0);
    weights[support[0]] = 1;
    return { weights, lambda: 2 * Sigma[support[0]][support[0]], nu: target === null ? null : 0, support };
  }
  const k = target === null ? 1 : 2;
  const size = m + k;
  const A = Array.from({ length: size }, () => new Array(size).fill(0));
  const b = new Array(size).fill(0);
  support.forEach((i, r) => {
    support.forEach((j, c) => { A[r][c] = 2 * Sigma[i][j]; });
    A[r][m] = -1;
    if (target !== null) A[r][m + 1] = -mu[i];
  });
  support.forEach((_, c) => { A[m][c] = 1; });
  b[m] = 1;
  if (target !== null) { support.forEach((i, c) => { A[m + 1][c] = mu[i]; }); b[m + 1] = target; }
  const sol = solveLinear(A, b);
  if (!sol) return null;
  const weights = mu.map(() => 0);
  support.forEach((i, r) => { weights[i] = sol[r]; });
  return { weights, lambda: sol[m], nu: target === null ? null : sol[m + 1], support };
}

function supports(n) {
  const out = [];
  for (let mask = 1; mask < (1 << n); mask++) {
    out.push(Array.from({ length: n }, (_, i) => i).filter(i => mask & (1 << i)));
  }
  return out;
}

// Minimum-variance portfolio at a target expected return. Long-only by
// default, as in the paper (X_i >= 0); longOnly:false gives the unconstrained
// hyperbola branch. Returns null when the target is unattainable long-only
// (outside [min mu, max mu]) — with short sales banned, no portfolio has an
// expected return above the best single asset.
export function minVariancePortfolio(mu, Sigma, target = null, { longOnly = true } = {}) {
  const candidates = longOnly
    ? supports(mu.length).map(S => solveOnSupport(mu, Sigma, S, target))
    : [solveOnSupport(mu, Sigma, mu.map((_, i) => i), target)];
  let best = null;
  for (const cand of candidates) {
    if (!cand) continue;
    if (longOnly && cand.weights.some(w => w < -1e-9)) continue;
    const weights = cand.weights.map(w => (Math.abs(w) < 1e-12 ? 0 : w));
    const stats = portfolioStats(weights, mu, Sigma);
    if (target !== null && Math.abs(stats.mean - target) > 1e-7) continue;
    if (!best || stats.variance < best.variance - 1e-15) {
      best = { ...stats, lambda: cand.lambda, nu: cand.nu, support: cand.support };
    }
  }
  return best;
}

export function globalMinVariance(mu, Sigma, options) {
  return minVariancePortfolio(mu, Sigma, null, options);
}

// The efficient frontier: minimum variance at each target from the global
// minimum-variance mean up to the highest attainable mean. Below the GMV mean
// the same construction gives the inefficient lower branch, which the paper
// discards: more variance for less return.
export function efficientFrontier(mu, Sigma, { points = 41, longOnly = true } = {}) {
  const gmv = globalMinVariance(mu, Sigma, { longOnly });
  if (!gmv) return [];
  const top = longOnly ? Math.max(...mu) : Math.max(...mu) + 0.04;
  const out = [];
  for (let i = 0; i < points; i++) {
    const target = gmv.mean + (top - gmv.mean) * (i / (points - 1));
    const p = minVariancePortfolio(mu, Sigma, target, { longOnly });
    if (p) out.push(p);
  }
  return out;
}

// Unconstrained frontier constants (Merton's A, B, C, D): with short sales
// allowed the frontier is the hyperbola
//   V(mu_p) = (A mu_p^2 - 2 B mu_p + C) / D,
//   A = 1' Sigma^-1 1, B = 1' Sigma^-1 mu, C = mu' Sigma^-1 mu, D = AC - B^2.
// Two-fund separation: every point of it is a combination of any two of its
// portfolios, because w(mu_p) is affine in mu_p.
export function frontierConstants(mu, Sigma) {
  const inv = invertMatrix(Sigma);
  if (!inv) return null;
  const ones = mu.map(() => 1);
  const A = dot(ones, matVec(inv, ones));
  const B = dot(ones, matVec(inv, mu));
  const C = dot(mu, matVec(inv, mu));
  const D = A * C - B * B;
  return { A, B, C, D, gmvMean: B / A, gmvVariance: 1 / A };
}

export function hyperbolaVariance(constants, target) {
  const { A, B, C, D } = constants;
  return (A * target * target - 2 * B * target + C) / D;
}

export function sharpeRatio(stats, riskFree) {
  return stats.vol > 0 ? (stats.mean - riskFree) / stats.vol : null;
}

// Tangency portfolio (Tobin 1958 extension): the risky portfolio maximising
// the Sharpe ratio (mu_p - r_f) / sigma_p. Unconstrained, w is proportional
// to Sigma^-1 (mu - r_f 1). Long-only, the optimum's support satisfies the
// same proportionality on that support, so enumerating supports and keeping
// the best feasible Sharpe ratio is exact for three assets.
export function tangencyPortfolio(mu, Sigma, riskFree, { longOnly = true } = {}) {
  const excess = mu.map(m => m - riskFree);
  const candidateSupports = longOnly ? supports(mu.length) : [mu.map((_, i) => i)];
  let best = null;
  for (const S of candidateSupports) {
    const sub = S.map(i => S.map(j => Sigma[i][j]));
    const raw = solveLinear(sub, S.map(i => excess[i]));
    if (!raw) continue;
    const total = raw.reduce((s, v) => s + v, 0);
    if (Math.abs(total) < 1e-12) continue;
    const weights = mu.map(() => 0);
    S.forEach((i, r) => { weights[i] = raw[r] / total; });
    if (longOnly && weights.some(w => w < -1e-9)) continue;
    const stats = portfolioStats(weights.map(w => (Math.abs(w) < 1e-12 ? 0 : w)), mu, Sigma);
    const sharpe = sharpeRatio(stats, riskFree);
    if (sharpe === null) continue;
    if (!best || sharpe > best.sharpe) best = { ...stats, sharpe, support: S };
  }
  return best;
}

// Capital allocation line: fraction t in the tangency portfolio, 1 - t in
// the risk-free asset (t > 1 is borrowing at r_f to lever). Every point has
// the tangency Sharpe ratio — that constancy is two-fund separation.
export function capitalAllocation(riskFree, tangency, t) {
  return {
    t,
    mean: riskFree + t * (tangency.mean - riskFree),
    vol: Math.abs(t) * tangency.vol,
    sharpe: tangency.sharpe,
  };
}

// Diversification arithmetic (Experiment 03): n equal-weighted assets, each
// volatility sigma, common pairwise correlation rho. Then
//   V_n = sigma^2 [ rho + (1 - rho) / n ].
// The (1 - rho)/n part is diversifiable and dies as n grows; rho sigma^2 is
// the floor no number of assets removes — Markowitz: "Diversification cannot
// eliminate all variance" when securities are intercorrelated (p. 79). At
// rho = 1 the benefit collapses entirely: V_n = sigma^2 for every n.
export function equalWeightVariance(n, vol, rho) {
  return vol * vol * (rho + (1 - rho) / n);
}

export function diversificationFloor(vol, rho) {
  return Math.sqrt(Math.max(rho, 0)) * vol;
}

// Diversification ratio: weighted-average asset volatility over portfolio
// volatility. 1 means no benefit (perfect correlation); larger is more
// diversification actually delivered by the covariance structure.
export function diversificationRatio(weights, vols, Sigma) {
  const { vol } = portfolioStats(weights, vols.map(() => 0), Sigma);
  return vol > 0 ? dot(weights, vols) / vol : null;
}

// Eigenvalues of a symmetric matrix by cyclic Jacobi rotation. Covariance
// geometry: Sigma's eigenvalues are the variances along its principal axes;
// a near-zero eigenvalue is a near-arbitrage direction (a hedged combination
// with almost no variance), and a negative one means the "covariance" matrix
// is not a covariance matrix at all.
export function symmetricEigenvalues(A) {
  const n = A.length;
  const M = A.map(row => [...row]);
  for (let sweep = 0; sweep < 100; sweep++) {
    let off = 0;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += M[p][q] * M[p][q];
    if (off < 1e-24) break;
    for (let p = 0; p < n; p++) {
      for (let q = p + 1; q < n; q++) {
        if (Math.abs(M[p][q]) < 1e-15) continue;
        const theta = 0.5 * Math.atan2(2 * M[p][q], M[q][q] - M[p][p]);
        const c = Math.cos(theta), s = Math.sin(theta);
        for (let k = 0; k < n; k++) {
          const mkp = M[k][p], mkq = M[k][q];
          M[k][p] = c * mkp - s * mkq;
          M[k][q] = s * mkp + c * mkq;
        }
        for (let k = 0; k < n; k++) {
          const mpk = M[p][k], mqk = M[q][k];
          M[p][k] = c * mpk - s * mqk;
          M[q][k] = s * mpk + c * mqk;
        }
      }
    }
  }
  return M.map((row, i) => row[i]).sort((a, b) => b - a);
}
