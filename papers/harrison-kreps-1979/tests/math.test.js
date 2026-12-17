import test from "node:test";
import assert from "node:assert/strict";
import {
  buildMarket, feasibleMeasures, arbitragePortfolio, statePrices,
  priceAt, nodeCheck, DEFAULT_PAYOFFS,
} from "../src/lib/market.js";

const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;

test("default market: forward 105, segment between (1/2,0,1/2) and (0,1,0)", () => {
  const market = buildMarket();
  assert.ok(near(market.forwardPrice, 105));
  const { vertices, exists, equivalentExists, status } = feasibleMeasures(market);
  assert.equal(exists, true);
  assert.equal(equivalentExists, true);
  assert.equal(status, "no-arbitrage");
  assert.equal(vertices.length, 2);
  const sorted = [...vertices].sort((x, y) => y[0] - x[0]);
  assert.ok(sorted[0].every((v, i) => near(v, [0.5, 0, 0.5][i])));
  assert.ok(sorted[1].every((v, i) => near(v, [0, 1, 0][i])));
});

test("every feasible vertex is a probability pricing bond and stock", () => {
  for (const stockPrice of [80, 90, 100, 110, 120]) {
    const market = buildMarket({ stockPrice });
    for (const q of feasibleMeasures(market).vertices) {
      assert.ok(near(q.reduce((s, v) => s + v, 0), 1));
      assert.ok(q.every(v => v >= 0));
      assert.ok(near(priceAt(q, DEFAULT_PAYOFFS, market.bondPrice), stockPrice, 1e-7));
      assert.ok(near(priceAt(q, [1, 1, 1], market.bondPrice), market.bondPrice));
    }
  }
});

test("representative measure is equivalent (all q > 0) inside the bounds", () => {
  for (const stockPrice of [77, 85, 100, 115, 123]) {
    const { representative, equivalentExists } = feasibleMeasures(buildMarket({ stockPrice }));
    assert.equal(equivalentExists, true);
    assert.ok(representative.every(v => v > 0), `price ${stockPrice}`);
  }
});

test("price bounds are the discounted worst and best payoffs", () => {
  const { priceBounds } = buildMarket();
  assert.ok(near(priceBounds.low, 80 / 1.05));
  assert.ok(near(priceBounds.high, 130 / 1.05));
});

test("segment shrinks toward the Up corner as price rises to the bound", () => {
  const width = price => {
    const vs = feasibleMeasures(buildMarket({ stockPrice: price })).vertices;
    return Math.hypot(vs[0][0] - vs[1][0], vs[0][1] - vs[1][1]);
  };
  assert.ok(width(120) < width(100));
  assert.ok(width(85) < width(100));
  const nearTop = feasibleMeasures(buildMarket({ stockPrice: 123 })).vertices;
  assert.ok(Math.min(...nearTop.map(q => q[0])) > 0.8);
});

test("at the upper bound only the corner (1,0,0) remains: not equivalent", () => {
  const market = buildMarket({ stockPrice: 130 / 1.05 });
  const { vertices, exists, equivalentExists, status } = feasibleMeasures(market);
  assert.equal(exists, true);
  assert.equal(equivalentExists, false);
  assert.equal(status, "boundary");
  assert.equal(vertices.length, 1);
  assert.ok(vertices[0].every((v, i) => near(v, [1, 0, 0][i], 1e-7)));
});

test("at the lower bound only the corner (0,0,1) remains: not equivalent", () => {
  const market = buildMarket({ stockPrice: 80 / 1.05 });
  const { vertices, equivalentExists, status } = feasibleMeasures(market);
  assert.equal(equivalentExists, false);
  assert.equal(status, "boundary");
  assert.ok(vertices[0].every((v, i) => near(v, [0, 0, 1][i], 1e-7)));
});

test("above the bound the feasible set is empty and status says why", () => {
  const { vertices, exists, status } = feasibleMeasures(buildMarket({ stockPrice: 130 }));
  assert.equal(exists, false);
  assert.equal(vertices.length, 0);
  assert.equal(status, "arbitrage-high");
  assert.equal(feasibleMeasures(buildMarket({ stockPrice: 70 })).status, "arbitrage-low");
});

test("dear stock: short stock + F bonds is a strict zero-cost arbitrage", () => {
  const market = buildMarket({ stockPrice: 130 }); // F = 136.5 > 130
  const arb = arbitragePortfolio(market);
  assert.equal(arb.direction, "short-stock");
  assert.ok(near(arb.cost, 0, 1e-9));
  assert.ok(arb.payoff.every((v, i) => near(v, 136.5 - DEFAULT_PAYOFFS[i])));
  assert.ok(arb.strict);
  assert.ok(near(arb.minPayoff, 6.5));
});

test("cheap stock: long stock - F bonds is a strict zero-cost arbitrage", () => {
  const market = buildMarket({ stockPrice: 70 }); // F = 73.5 < 80
  const arb = arbitragePortfolio(market);
  assert.equal(arb.direction, "long-stock");
  assert.ok(near(arb.cost, 0, 1e-9));
  assert.ok(arb.payoff.every((v, i) => near(v, DEFAULT_PAYOFFS[i] - 73.5)));
  assert.ok(arb.strict);
  assert.ok(near(arb.minPayoff, 6.5));
});

test("boundary arbitrage is weak: nonnegative, zero in the extreme state", () => {
  const arb = arbitragePortfolio(buildMarket({ stockPrice: 130 / 1.05 }));
  assert.ok(near(arb.cost, 0, 1e-9));
  assert.ok(arb.payoff.every(v => v >= -1e-9));
  assert.ok(near(arb.minPayoff, 0, 1e-7));
  assert.ok(arb.maxPayoff > 0);
  assert.equal(arb.strict, false);
});

test("no arbitrage portfolio exists in the interior (first theorem, <= direction)", () => {
  for (const stockPrice of [77, 90, 100, 110, 123]) {
    assert.equal(arbitragePortfolio(buildMarket({ stockPrice })), null);
  }
});

test("state prices are strictly positive exactly when no-arbitrage holds", () => {
  const inside = statePrices(buildMarket({ stockPrice: 100 }));
  assert.ok(inside.every(v => v > 0));
  // Separating hyperplane: price = sum psi_s * payoff_s, bond price = sum psi.
  assert.ok(near(inside.reduce((s, psi, i) => s + psi * DEFAULT_PAYOFFS[i], 0), 100, 1e-7));
  assert.ok(near(inside.reduce((s, v) => s + v, 0), 1 / 1.05));
  assert.equal(statePrices(buildMarket({ stockPrice: 130 })), null);
  const boundary = statePrices(buildMarket({ stockPrice: 130 / 1.05 }));
  assert.ok(boundary.some(v => near(v, 0, 1e-9)));
});

test("multiperiod node check repeats the same condition conditionally", () => {
  const ok = nodeCheck({ price: 115, payoffs: [140, 120, 100] }); // F=120.75 in (100,140)
  assert.equal(ok.status, "no-arbitrage");
  assert.equal(ok.arbitrage, null);
  const bad = nodeCheck({ price: 140, payoffs: [140, 120, 100] }); // F=147 > 140
  assert.equal(bad.status, "arbitrage-high");
  assert.ok(bad.arbitrage.strict);
  assert.ok(near(bad.arbitrage.cost, 0, 1e-9));
});

test("invalid payoff order is rejected", () => {
  assert.throws(() => buildMarket({ stockPayoffs: [80, 105, 130] }), RangeError);
  assert.throws(() => buildMarket({ stockPayoffs: [105, 105, 80] }), RangeError);
});
