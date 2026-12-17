import test from "node:test";
import assert from "node:assert/strict";
import {
  capmExpectedReturn, alpha, betaFromCovariance, betaFromCorrelation,
  priceOfCovarianceRisk, varianceDecomposition, capitalMarketLine, marketSharpe,
  securityMarketLine, portfolioBeta, diversifiedVariance, marketModelRegression,
  pricedAssets, SAMPLE_ASSETS,
} from "../src/lib/capm.js";

const near = (a, b, tol = 1e-12) => Math.abs(a - b) <= tol;

test("SML: beta 0 earns the risk-free rate, beta 1 earns the market return", () => {
  assert.ok(near(capmExpectedReturn(0.03, 0, 0.06), 0.03));
  assert.ok(near(capmExpectedReturn(0.03, 1, 0.06), 0.09));
  assert.ok(near(capmExpectedReturn(0.03, 1.5, 0.06), 0.12));
  assert.ok(near(capmExpectedReturn(0.03, -0.5, 0.06), 0.0)); // hedge asset can earn below R_f
});

test("alpha is the vertical distance from the SML", () => {
  assert.ok(near(alpha(0.13, 0.03, 1.5, 0.06), 0.01));
  assert.ok(near(alpha(0.12, 0.03, 1.5, 0.06), 0));
  assert.ok(alpha(0.10, 0.03, 1.5, 0.06) < 0);
});

test("beta = cov/var, and excess return = lambda * cov", () => {
  const varM = 0.04, cov = 0.05;
  assert.ok(near(betaFromCovariance(cov, varM), 1.25));
  const lambda = priceOfCovarianceRisk(0.06, varM);
  assert.ok(near(lambda * cov, 1.25 * 0.06));
  assert.throws(() => betaFromCovariance(0.01, 0), RangeError);
});

test("beta from correlation agrees with the decomposition's implied correlation", () => {
  assert.ok(near(betaFromCorrelation(0.6, 0.30, 0.20), 0.9));
  const d = varianceDecomposition(0.9, 0.20, 0.24); // total vol = sqrt(.0324+.0576)=0.30
  assert.ok(near(d.totalVol, 0.30));
  assert.ok(near(d.correlation, 0.6));
  assert.throws(() => betaFromCorrelation(1.2, 0.3, 0.2), RangeError);
});

test("variance decomposition adds up; shares sum to one; R^2 = systematic share", () => {
  const d = varianceDecomposition(1.2, 0.18, 0.25);
  assert.ok(near(d.systematicVariance, 1.44 * 0.0324));
  assert.ok(near(d.totalVariance, d.systematicVariance + 0.0625));
  assert.ok(near(d.systematicShare + d.idiosyncraticShare, 1));
  assert.ok(near(d.rSquared, d.systematicShare));
  assert.ok(near(d.covariance, 1.2 * 0.0324));
  assert.ok(near(betaFromCovariance(d.covariance, 0.0324), 1.2));
});

test("raising idiosyncratic vol does not change the CAPM required return", () => {
  const quiet = varianceDecomposition(1.0, 0.18, 0.05);
  const wild = varianceDecomposition(1.0, 0.18, 0.60);
  assert.ok(wild.totalVol > quiet.totalVol);
  // Same beta => same point on the SML, whatever the total vol.
  assert.ok(near(capmExpectedReturn(0.03, 1, 0.06), 0.09));
  assert.ok(wild.systematicShare < quiet.systematicShare);
});

test("CML prices efficient portfolios by total vol; at sigma_m it meets the SML", () => {
  assert.ok(near(marketSharpe(0.06, 0.20), 0.30));
  assert.ok(near(capitalMarketLine(0.03, 0.06, 0.20, 0), 0.03));
  assert.ok(near(capitalMarketLine(0.03, 0.06, 0.20, 0.20), capmExpectedReturn(0.03, 1, 0.06)));
  assert.ok(near(capitalMarketLine(0.03, 0.06, 0.20, 0.40), 0.15)); // levered market
});

test("security market line points are linear in beta with slope = premium", () => {
  const pts = securityMarketLine(0.02, 0.05, -0.5, 2.5, 60);
  assert.equal(pts.length, 61);
  for (let i = 1; i < pts.length; i++)
    assert.ok(near((pts[i].expectedReturn - pts[i - 1].expectedReturn) /
                   (pts[i].beta - pts[i - 1].beta), 0.05, 1e-9));
});

test("portfolio beta is the value-weighted average of asset betas", () => {
  assert.ok(near(portfolioBeta([0.6, 0.4], [0.5, 1.5]), 0.9));
  assert.ok(near(portfolioBeta([1], [1]), 1));
  assert.throws(() => portfolioBeta([0.5], [1, 2]), RangeError);
});

test("diversification kills idiosyncratic variance as 1/N, systematic stays", () => {
  const one = diversifiedVariance(1.1, 0.18, 0.30, 1);
  const many = diversifiedVariance(1.1, 0.18, 0.30, 100);
  assert.ok(near(many.idiosyncraticVariance, one.idiosyncraticVariance / 100));
  assert.ok(near(many.systematicVariance, one.systematicVariance));
  assert.ok(many.totalVol > 1.1 * 0.18 && many.totalVol < one.totalVol);
  assert.ok(near(diversifiedVariance(1.1, 0.18, 0.30, 100000).totalVol, 1.1 * 0.18, 1e-4));
});

test("market-model OLS recovers a known alpha and beta exactly", () => {
  const m = [-0.04, -0.01, 0.02, 0.05, 0.03, -0.02];
  const y = m.map(x => 0.005 + 1.3 * x);
  const r = marketModelRegression(m, y);
  assert.ok(near(r.alpha, 0.005, 1e-12));
  assert.ok(near(r.beta, 1.3, 1e-12));
  assert.ok(near(r.rSquared, 1, 1e-12));
  assert.ok(r.residualVariance < 1e-24);
});

test("OLS beta equals cov/var and residuals are orthogonal to the market", () => {
  const m = [0.03, -0.02, 0.05, 0.01, -0.04, 0.06, 0.0];
  const y = [0.05, -0.01, 0.04, 0.02, -0.03, 0.09, 0.01];
  const r = marketModelRegression(m, y);
  const mean = a => a.reduce((s, x) => s + x, 0) / a.length;
  const cov = mean(m.map((x, i) => (x - mean(m)) * (y[i] - mean(y))));
  const varM = mean(m.map(x => (x - mean(m)) ** 2));
  assert.ok(near(r.beta, betaFromCovariance(cov, varM), 1e-12));
  assert.ok(near(r.residuals.reduce((s, e) => s + e, 0), 0, 1e-12));
  assert.ok(r.rSquared >= 0 && r.rSquared <= 1);
});

test("sample assets: market has beta 1, alpha 0; pricing errors round-trip", () => {
  const priced = pricedAssets(0.03, 0.06);
  const market = priced.find(a => a.beta === 1);
  assert.ok(near(market.requiredReturn, 0.09) && near(market.pricingError, 0));
  for (const a of priced) {
    assert.ok(near(a.observedReturn - a.requiredReturn, a.alpha));
    assert.ok(near(a.pricingError, a.alpha));
  }
  assert.equal(priced.length, SAMPLE_ASSETS.length);
});

test("invalid inputs are rejected, not silently priced", () => {
  assert.throws(() => capmExpectedReturn(0.03, NaN, 0.06), RangeError);
  assert.throws(() => varianceDecomposition(1, -0.1, 0.2), RangeError);
  assert.throws(() => diversifiedVariance(1, 0.18, 0.3, 0), RangeError);
  assert.throws(() => marketModelRegression([0.01, 0.01, 0.01], [0.02, 0.03, 0.04]), RangeError);
});
