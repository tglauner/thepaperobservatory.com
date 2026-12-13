import test from "node:test";
import assert from "node:assert/strict";
import {
  buildMarket, martingaleMeasures, claimPriceInterval, claimPriceAt,
  replicate, callPayoff, solveLinear,
} from "../src/lib/market.js";

const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;

test("solveLinear solves and detects singularity", () => {
  assert.deepEqual(solveLinear([[2, 0], [0, 4]], [2, 8]), [1, 2]);
  assert.equal(solveLinear([[1, 1], [2, 2]], [1, 2]), null);
});

test("bond plus stock in three states: many martingale measures, incomplete", () => {
  const market = buildMarket();
  const { vertices, exists, unique, complete } = martingaleMeasures(market);
  assert.equal(exists, true);
  assert.equal(unique, false);
  assert.equal(complete, false);
  assert.equal(vertices.length, 2);
  // 2a + b = 1 with a,b,c >= 0, a+b+c = 1: endpoints (1/2,0,1/2) and (0,1,0).
  const sorted = [...vertices].sort((x, y) => y[0] - x[0]);
  assert.ok(sorted[0].every((v, i) => near(v, [0.5, 0, 0.5][i])));
  assert.ok(sorted[1].every((v, i) => near(v, [0, 1, 0][i])));
});

test("every vertex is a probability and prices the stock (martingale property)", () => {
  const market = buildMarket();
  for (const q of martingaleMeasures(market).vertices) {
    assert.ok(near(q.reduce((s, v) => s + v, 0), 1));
    assert.ok(near(claimPriceAt(q, [130, 105, 80], market.bondPrice), 100, 1e-7));
    assert.ok(near(claimPriceAt(q, [1, 1, 1], market.bondPrice), market.bondPrice));
  }
});

test("call price is an interval, not a number, in the incomplete market", () => {
  const market = buildMarket();
  const payoff = callPayoff(105); // [25, 0, 0]
  const { low, high, unique } = claimPriceInterval(market, payoff);
  assert.equal(unique, false);
  assert.ok(near(low, 0));
  assert.ok(near(high, 25 * 0.5 / 1.05, 1e-9));
});

test("adding the middle-state claim makes the measure unique: complete", () => {
  const market = buildMarket({ includeExtra: true });
  const { vertices, unique, complete } = martingaleMeasures(market);
  assert.equal(unique, true);
  assert.equal(complete, true);
  assert.equal(vertices.length, 1);
  assert.ok(vertices[0].every((v, i) => near(v, [0.35, 0.30, 0.35][i], 1e-9)));
});

test("in the complete market the call has one price inside the old interval", () => {
  const incomplete = claimPriceInterval(buildMarket(), callPayoff(105));
  const complete = claimPriceInterval(buildMarket({ includeExtra: true }), callPayoff(105));
  assert.equal(complete.unique, true);
  assert.ok(near(complete.low, complete.high));
  assert.ok(near(complete.low, 25 * 0.35 / 1.05, 1e-9));
  assert.ok(complete.low > incomplete.low && complete.low < incomplete.high);
});

test("replication holdings reproduce the claim in every state at the unique price", () => {
  const market = buildMarket({ includeExtra: true });
  const payoff = callPayoff(105);
  const rep = replicate(market, payoff);
  assert.ok(rep.replicated.every((v, i) => near(v, payoff[i], 1e-9)));
  const { low } = claimPriceInterval(market, payoff);
  assert.ok(near(rep.cost, low, 1e-9));
});

test("no replication with only bond and stock", () => {
  assert.equal(replicate(buildMarket(), callPayoff(105)), null);
});

test("a mispriced third asset destroys every martingale measure (arbitrage)", () => {
  const market = buildMarket({ includeExtra: true, extraPrice: 12 }); // implies q_mid = 1.26 > 1
  const { exists, vertices } = martingaleMeasures(market);
  assert.equal(exists, false);
  assert.equal(vertices.length, 0);
  assert.equal(claimPriceInterval(market, callPayoff(105)).exists, false);
});

test("a claim already spanned by bond and stock has a point price even when incomplete", () => {
  const market = buildMarket();
  const payoff = [130, 105, 80].map(s => s + 10); // stock + 10 bonds
  const { low, high } = claimPriceInterval(market, payoff);
  assert.ok(near(low, high, 1e-9));
  assert.ok(near(low, 100 + 10 / 1.05, 1e-9));
});

test("raising the up payoff widens the feasible set toward the down state", () => {
  const base = martingaleMeasures(buildMarket()).vertices;
  const wider = martingaleMeasures(buildMarket({ stockPayoffs: [160, 105, 80] })).vertices;
  const maxUp = vs => Math.max(...vs.map(q => q[0]));
  assert.ok(maxUp(wider) < maxUp(base));
  for (const q of wider) assert.ok(near(claimPriceAt(q, [160, 105, 80], 1 / 1.05), 100, 1e-7));
});

test("strike moves the interval monotonically", () => {
  const market = buildMarket({ includeExtra: true });
  const prices = [90, 100, 105, 115, 130].map(k => claimPriceInterval(market, callPayoff(k)).low);
  for (let i = 1; i < prices.length; i++) assert.ok(prices[i] <= prices[i - 1] + 1e-12);
  assert.ok(near(prices.at(-1), 0));
});
