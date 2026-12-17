import test from "node:test";
import assert from "node:assert/strict";
import {
  aCoefficient, bCoefficient, bondPrice, classifyCurve, forwardRate, halfLife,
  logA, longYield, negativeRateProbability, normalCdf, ouMean, ouVariance,
  riskNeutralTheta, simulatePaths, stationarySd, yieldRate,
} from "../src/lib/vasicek.js";

const P = { kappa: 0.3, theta: 0.04, sigma: 0.02, lambda: 0.1 };
const close = (a, b, tol = 1e-10) => assert.ok(Math.abs(a - b) <= tol, `${a} !~= ${b}`);

test("B(0) = 0 and B(tau) ~ tau for short maturities", () => {
  assert.equal(bCoefficient(0, P.kappa), 0);
  close(bCoefficient(1e-6, P.kappa), 1e-6, 1e-11);
  close(bCoefficient(0.01, P.kappa) / 0.01, 1 - (P.kappa * 0.01) / 2, 1e-5);
});

test("B saturates at 1/kappa and is increasing and concave", () => {
  close(bCoefficient(500, P.kappa), 1 / P.kappa, 1e-12);
  const bs = [0.5, 1, 2, 5, 10, 30].map((tau) => bCoefficient(tau, P.kappa));
  for (let i = 1; i < bs.length; i += 1) assert.ok(bs[i] > bs[i - 1]);
  const increments = bs.slice(1).map((b, i) => b - bs[i]);
  assert.ok(increments.at(-1) < increments[0]);
});

test("B satisfies its (degenerate Riccati) ODE B' = 1 - kappa B", () => {
  for (const tau of [0.1, 1, 5, 20]) {
    const h = 1e-6;
    const derivative = (bCoefficient(tau + h, P.kappa) - bCoefficient(tau - h, P.kappa)) / (2 * h);
    close(derivative, 1 - P.kappa * bCoefficient(tau, P.kappa), 1e-7);
  }
});

test("log A satisfies A'/A = -kappa thetaQ B + sigma^2 B^2 / 2, A(0) = 1", () => {
  assert.equal(aCoefficient(0, P), 1);
  for (const tau of [0.5, 3, 10]) {
    const h = 1e-6;
    const derivative = (logA(tau + h, P) - logA(tau - h, P)) / (2 * h);
    const B = bCoefficient(tau, P.kappa);
    close(derivative, -P.kappa * riskNeutralTheta(P) * B + 0.5 * P.sigma ** 2 * B ** 2, 1e-7);
  }
});

test("bond price at T = t is par for any short rate", () => {
  for (const r of [-0.02, 0, 0.03, 0.12]) assert.equal(bondPrice(0, r, P), 1);
});

test("bond price falls as r rises, with log-sensitivity -B(tau)", () => {
  assert.ok(bondPrice(10, 0.06, P) < bondPrice(10, 0.02, P));
  const ratio = Math.log(bondPrice(10, 0.05, P) / bondPrice(10, 0.03, P));
  close(ratio, -bCoefficient(10, P.kappa) * 0.02, 1e-12);
});

test("yield tends to r at tau=0 and to R(infinity) at long maturities", () => {
  assert.equal(yieldRate(0, 0.025, P), 0.025);
  close(yieldRate(1e-7, 0.025, P), 0.025, 1e-6);
  close(yieldRate(5000, 0.025, P), longYield(P), 2e-5);
  close(longYield(P), P.theta + (P.lambda * P.sigma) / P.kappa - P.sigma ** 2 / (2 * P.kappa ** 2), 1e-15);
});

test("yield formula (paper eq. 29) matches -log P / tau", () => {
  for (const tau of [0.25, 1, 5, 10, 30]) {
    close(yieldRate(tau, 0.025, P), -Math.log(bondPrice(tau, 0.025, P)) / tau, 1e-12);
  }
});

test("forward rates integrate to -log P", () => {
  const tau = 10;
  const n = 20000;
  let integral = 0;
  for (let i = 0; i < n; i += 1) integral += forwardRate(((i + 0.5) * tau) / n, 0.025, P) * (tau / n);
  close(integral, -Math.log(bondPrice(tau, 0.025, P)), 1e-7);
  close(forwardRate(0, 0.025, P), 0.025, 1e-12);
  close(forwardRate(500, 0.025, P), longYield(P), 1e-9);
});

test("curve shapes: upward, humped and inverted presets classify and behave", () => {
  assert.equal(classifyCurve(0.01, P), "upward");
  assert.equal(classifyCurve(0.045, P), "humped");
  assert.equal(classifyCurve(0.09, P), "inverted");
  const yields = (r) => [0, 1, 3, 10, 30].map((tau) => yieldRate(tau, r, P));
  const up = yields(0.01);
  assert.ok(up.every((y, i) => i === 0 || y > up[i - 1]));
  const down = yields(0.09);
  assert.ok(down.every((y, i) => i === 0 || y < down[i - 1]));
  const humped = yields(0.045);
  assert.ok(humped[1] > humped[0] && humped.at(-1) < humped[1]);
});

test("OU conditional mean and variance reach the stationary law", () => {
  close(ouMean(0, 0.01, P), 0.01, 1e-15);
  close(ouMean(200, 0.01, P), P.theta, 1e-12);
  assert.equal(ouVariance(0, P), 0);
  close(ouVariance(200, P), stationarySd(P) ** 2, 1e-15);
  close(halfLife(P.kappa), Math.LN2 / P.kappa, 1e-15);
  close(ouMean(halfLife(P.kappa), 0.08, P), (0.08 + P.theta) / 2, 1e-12);
});

test("negative-rate probability: Gaussian mass below zero", () => {
  close(normalCdf(0), 0.5, 1e-7);
  close(negativeRateProbability(Infinity, 0.03, { ...P, theta: 0 }), 0.5, 1e-7);
  assert.equal(negativeRateProbability(0, 0.03, P), 0);
  const lowVol = negativeRateProbability(Infinity, 0.03, { ...P, sigma: 0.005 });
  const highVol = negativeRateProbability(Infinity, 0.03, { ...P, sigma: 0.04 });
  assert.ok(highVol > lowVol && lowVol > 0);
  // Stationary value matches Phi(-theta / (sigma/sqrt(2 kappa))) directly.
  close(
    negativeRateProbability(Infinity, 0.03, P),
    normalCdf(-P.theta / stationarySd(P)),
    1e-12,
  );
});

test("lambda (Vasicek's q) shifts thetaQ and the long yield; lambda=0 is expectations", () => {
  assert.equal(riskNeutralTheta({ ...P, lambda: 0 }), P.theta);
  assert.ok(longYield({ ...P, lambda: 0.4 }) > longYield({ ...P, lambda: -0.4 }));
  assert.ok(bondPrice(30, 0.03, { ...P, lambda: 0.4 }) < bondPrice(30, 0.03, { ...P, lambda: -0.4 }));
  // Lambda does not touch the physical OU law.
  assert.equal(
    negativeRateProbability(Infinity, 0.03, { ...P, lambda: 0.4 }),
    negativeRateProbability(Infinity, 0.03, { ...P, lambda: -0.4 }),
  );
});

test("seeded paths are reproducible, exact-stepped and mean-reverting", () => {
  const args = { seed: 1977, paths: 24, years: 10, stepsPerYear: 12, r0: 0.025, ...P };
  const a = simulatePaths(args);
  const b = simulatePaths(args);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, simulatePaths({ ...args, seed: 1978 }));
  assert.equal(a.length, 24);
  assert.equal(a[0].length, 121);
  assert.ok(a.every((path) => path[0] === 0.025 && path.every(Number.isFinite)));
  const finalMean = a.reduce((sum, path) => sum + path.at(-1), 0) / a.length;
  assert.ok(Math.abs(finalMean - ouMean(10, 0.025, P)) < 0.02);
});

test("invalid parameters are rejected", () => {
  assert.throws(() => bCoefficient(1, 0), RangeError);
  assert.throws(() => bondPrice(-1, 0.03, P), RangeError);
  assert.throws(() => longYield({ ...P, sigma: -0.01 }), RangeError);
});
