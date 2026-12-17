import test from "node:test";
import assert from "node:assert/strict";
import {
  covarianceMatrix, isPositiveSemidefinite, portfolioStats, maxReturnPortfolio,
  minVariancePortfolio, globalMinVariance, efficientFrontier,
  frontierConstants, hyperbolaVariance, tangencyPortfolio, capitalAllocation,
  equalWeightVariance, diversificationFloor, diversificationRatio,
  symmetricEigenvalues, sharpeRatio,
} from "../src/lib/markowitz.js";

const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;
const MU = [0.06, 0.10, 0.14];
const VOLS = [0.10, 0.16, 0.24];
const SIGMA = covarianceMatrix(VOLS, [0.3, 0.1, 0.5]);

test("covariance matrix: Sigma_ij = rho_ij sigma_i sigma_j, symmetric", () => {
  assert.ok(near(SIGMA[0][0], 0.01));
  assert.ok(near(SIGMA[0][1], 0.3 * 0.10 * 0.16));
  assert.ok(near(SIGMA[1][2], 0.5 * 0.16 * 0.24));
  assert.ok(near(SIGMA[2][0], SIGMA[0][2]));
});

test("pairwise |rho| <= 1 is not enough: impossible correlations are not PSD", () => {
  assert.equal(isPositiveSemidefinite(SIGMA), true);
  // rho12 = rho13 = 0.9 forces rho23 to be large positive; -0.9 is impossible.
  assert.equal(isPositiveSemidefinite(covarianceMatrix(VOLS, [0.9, 0.9, -0.9])), false);
  assert.equal(isPositiveSemidefinite(covarianceMatrix(VOLS, [1, 1, 1])), true);
});

test("portfolio mean is the weighted average; variance is w' Sigma w", () => {
  const w = [0.5, 0.3, 0.2];
  const s = portfolioStats(w, MU, SIGMA);
  assert.ok(near(s.mean, 0.5 * 0.06 + 0.3 * 0.10 + 0.2 * 0.14));
  let v = 0;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) v += w[i] * w[j] * SIGMA[i][j];
  assert.ok(near(s.variance, v));
  assert.ok(near(s.vol, Math.sqrt(v)));
});

test("maximising expected return alone never diversifies (Markowitz's rejection)", () => {
  const { weights, mean } = maxReturnPortfolio(MU);
  assert.deepEqual(weights, [0, 0, 1]);
  assert.equal(mean, 0.14);
});

test("two uncorrelated equal-vol assets: GMV is 50/50 with vol sigma/sqrt(2)", () => {
  const S = covarianceMatrix([0.2, 0.2], [0]);
  const gmv = globalMinVariance([0.05, 0.09], S);
  assert.ok(gmv.weights.every(w => near(w, 0.5)));
  assert.ok(near(gmv.vol, 0.2 / Math.sqrt(2)));
});

test("GMV beats every single asset's volatility and satisfies KKT on its support", () => {
  const gmv = globalMinVariance(MU, SIGMA);
  assert.ok(gmv.vol < Math.min(...VOLS));
  assert.ok(near(gmv.weights.reduce((a, b) => a + b, 0), 1));
  assert.ok(gmv.weights.every(w => w >= 0));
  // KKT: 2 Sigma w = lambda * 1 on the support; lambda = 2V at the GMV.
  for (const i of gmv.support) {
    const grad = 2 * SIGMA[i].reduce((s, v, j) => s + v * gmv.weights[j], 0);
    assert.ok(near(grad, gmv.lambda, 1e-10));
  }
  assert.ok(near(gmv.lambda, 2 * gmv.variance, 1e-10));
});

test("min-variance portfolio hits its target exactly and is long-only", () => {
  for (const target of [0.08, 0.10, 0.12, 0.14]) {
    const p = minVariancePortfolio(MU, SIGMA, target);
    assert.ok(near(p.mean, target, 1e-9), `target ${target}`);
    assert.ok(p.weights.every(w => w >= -1e-12));
    assert.ok(near(p.weights.reduce((a, b) => a + b, 0), 1));
  }
  // At the maximum attainable mean the only long-only portfolio is 100% Growth.
  assert.ok(minVariancePortfolio(MU, SIGMA, 0.14).weights.every((w, i) => near(w, [0, 0, 1][i], 1e-9)));
});

test("targets above the best asset are unattainable without short sales", () => {
  assert.equal(minVariancePortfolio(MU, SIGMA, 0.15), null);
  assert.equal(minVariancePortfolio(MU, SIGMA, 0.05), null);
  // With short sales allowed the same target is on the hyperbola.
  const p = minVariancePortfolio(MU, SIGMA, 0.15, { longOnly: false });
  assert.ok(near(p.mean, 0.15, 1e-9));
  assert.ok(p.weights.some(w => w < 0));
});

test("no feasible portfolio beats the frontier at the same mean (grid check)", () => {
  const target = 0.11;
  const frontier = minVariancePortfolio(MU, SIGMA, target);
  for (let a = 0; a <= 20; a++) for (let b = 0; b <= 20 - a; b++) {
    const w = [a / 20, b / 20, 1 - a / 20 - b / 20];
    const s = portfolioStats(w, MU, SIGMA);
    if (Math.abs(s.mean - target) < 0.002) assert.ok(s.variance >= frontier.variance - 0.002);
  }
});

test("efficient frontier: vol rises with target, starts at the GMV, ends at max mu", () => {
  const f = efficientFrontier(MU, SIGMA, { points: 21 });
  const gmv = globalMinVariance(MU, SIGMA);
  assert.ok(near(f[0].mean, gmv.mean, 1e-9) && near(f[0].vol, gmv.vol, 1e-9));
  assert.ok(near(f.at(-1).mean, 0.14, 1e-9));
  for (let i = 1; i < f.length; i++) {
    assert.ok(f[i].mean > f[i - 1].mean);
    assert.ok(f[i].vol >= f[i - 1].vol - 1e-12);
  }
});

test("raising correlations shifts the whole frontier to higher risk", () => {
  const low = globalMinVariance(MU, covarianceMatrix(VOLS, [0, 0, 0]));
  const high = globalMinVariance(MU, covarianceMatrix(VOLS, [0.8, 0.8, 0.8]));
  assert.ok(high.vol > low.vol);
  const perfect = globalMinVariance(MU, covarianceMatrix(VOLS, [1, 1, 1]));
  assert.ok(near(perfect.vol, Math.min(...VOLS), 1e-6)); // no diversification left
});

test("unconstrained frontier is the A-B-C-D hyperbola; GMV = (B/A, 1/A)", () => {
  const c = frontierConstants(MU, SIGMA);
  assert.ok(c.D > 0);
  const gmv = globalMinVariance(MU, SIGMA, { longOnly: false });
  assert.ok(near(c.gmvMean, gmv.mean, 1e-10));
  assert.ok(near(c.gmvVariance, gmv.variance, 1e-12));
  for (const target of [0.04, 0.08, 0.12, 0.16]) {
    const p = minVariancePortfolio(MU, SIGMA, target, { longOnly: false });
    assert.ok(near(p.variance, hyperbolaVariance(c, target), 1e-12));
  }
});

test("two-fund separation: combining two frontier portfolios stays on the frontier", () => {
  const p1 = minVariancePortfolio(MU, SIGMA, 0.08, { longOnly: false });
  const p2 = minVariancePortfolio(MU, SIGMA, 0.13, { longOnly: false });
  const w = p1.weights.map((x, i) => 0.4 * x + 0.6 * p2.weights[i]);
  const combo = portfolioStats(w, MU, SIGMA);
  const direct = minVariancePortfolio(MU, SIGMA, combo.mean, { longOnly: false });
  assert.ok(near(combo.variance, direct.variance, 1e-12));
});

test("tangency portfolio: w proportional to Sigma^-1 (mu - rf), maximal Sharpe", () => {
  const I = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const t = tangencyPortfolio([0.01, 0.02, 0.03], I, 0);
  assert.ok(t.weights.every((w, i) => near(w, [1 / 6, 2 / 6, 3 / 6][i], 1e-12)));
  const rf = 0.03;
  const tang = tangencyPortfolio(MU, SIGMA, rf);
  assert.ok(tang.weights.every(w => w >= 0));
  for (const p of efficientFrontier(MU, SIGMA, { points: 21 })) {
    assert.ok(tang.sharpe >= sharpeRatio(p, rf) - 1e-9);
  }
  for (let i = 0; i < 3; i++) {
    const single = portfolioStats(MU.map((_, j) => (j === i ? 1 : 0)), MU, SIGMA);
    assert.ok(tang.sharpe >= sharpeRatio(single, rf));
  }
});

test("capital allocation line keeps the tangency Sharpe ratio at every leverage", () => {
  const rf = 0.03;
  const tang = tangencyPortfolio(MU, SIGMA, rf);
  for (const t of [0.25, 0.5, 1, 1.5, 2]) {
    const p = capitalAllocation(rf, tang, t);
    assert.ok(near((p.mean - rf) / p.vol, tang.sharpe, 1e-12));
    assert.ok(near(p.mean, rf + t * (tang.mean - rf)));
  }
  assert.ok(near(capitalAllocation(rf, tang, 0).mean, rf));
});

test("diversification collapse: V_n = sigma^2[rho + (1-rho)/n], floor rho sigma^2", () => {
  assert.ok(near(equalWeightVariance(1, 0.2, 0.3), 0.04));
  assert.ok(near(equalWeightVariance(10, 0.2, 0.3), 0.04 * (0.3 + 0.7 / 10)));
  assert.ok(near(equalWeightVariance(100000, 0.2, 0.3), 0.04 * 0.3, 1e-6));
  assert.ok(near(diversificationFloor(0.2, 0.3), Math.sqrt(0.3) * 0.2));
  // rho = 1: no benefit at any n. rho = 0: variance dies like 1/n.
  for (const n of [1, 5, 50, 500]) assert.ok(near(equalWeightVariance(n, 0.2, 1), 0.04));
  assert.ok(near(equalWeightVariance(100, 0.2, 0), 0.04 / 100));
  // Monotone in n for rho < 1, and higher rho is worse at fixed n > 1.
  assert.ok(equalWeightVariance(20, 0.2, 0.3) < equalWeightVariance(5, 0.2, 0.3));
  assert.ok(equalWeightVariance(20, 0.2, 0.8) > equalWeightVariance(20, 0.2, 0.3));
});

test("diversification ratio is 1 at perfect correlation, > 1 otherwise", () => {
  const w = [1 / 3, 1 / 3, 1 / 3];
  assert.ok(near(diversificationRatio(w, VOLS, covarianceMatrix(VOLS, [1, 1, 1])), 1, 1e-9));
  assert.ok(diversificationRatio(w, VOLS, SIGMA) > 1.1);
});

test("eigenvalues: trace preserved, all positive for a genuine covariance", () => {
  const eig = symmetricEigenvalues(SIGMA);
  assert.ok(near(eig.reduce((a, b) => a + b, 0), SIGMA[0][0] + SIGMA[1][1] + SIGMA[2][2], 1e-12));
  assert.ok(eig.every(v => v > 0));
  assert.ok(eig[0] >= eig[1] && eig[1] >= eig[2]);
  const bad = symmetricEigenvalues(covarianceMatrix(VOLS, [0.9, 0.9, -0.9]));
  assert.ok(bad.at(-1) < 0);
  assert.deepEqual(symmetricEigenvalues([[2, 0], [0, 5]]), [5, 2]);
});
