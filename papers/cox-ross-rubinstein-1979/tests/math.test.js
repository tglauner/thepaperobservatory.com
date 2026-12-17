import test from "node:test";
import assert from "node:assert/strict";
import { binomialPrice, blackScholes, buildTree, convergence, crrParameters, payoff } from "../src/lib/binomial.js";

const base = { spot: 100, strike: 100, rate: 0.05, volatility: 0.2, time: 1, steps: 100, type: "call" };
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) < tol, `${msg}: ${a} vs ${b}`);

test("CRR calibration: u*d=1, p in (0,1), risk-neutral drift matches rate", () => {
  const { u, d, p, growth } = crrParameters(base);
  near(u * d, 1, 1e-12, "u*d");
  assert.ok(p > 0 && p < 1);
  near(p * u + (1 - p) * d, growth, 1e-12, "E_Q[S1]/S0 = exp(r dt)");
});

test("convergence to Black-Scholes: call and put (error shrinks, <2c at 500 steps)", () => {
  const bs = blackScholes(base);
  for (const type of ["call", "put"]) {
    const err = n => Math.abs(binomialPrice({ ...base, type, steps: n }).price - bs[type]);
    assert.ok(err(500) < 0.02, `${type} 500-step error ${err(500)}`);
    assert.ok(err(500) < err(5), `${type} error should shrink: ${err(5)} -> ${err(500)}`);
  }
  // Known textbook value: S=K=100, r=5%, sigma=20%, T=1 call = 10.4506
  near(bs.call, 10.4506, 1e-3, "BS call textbook");
  near(binomialPrice({ ...base, steps: 1000 }).price, 10.4506, 0.01, "CRR 1000-step call");
});

test("convergence holds off-the-money and at higher vol", () => {
  for (const over of [{ spot: 80 }, { spot: 130, strike: 90 }, { volatility: 0.45, time: 0.25 }, { rate: 0.01, time: 3 }]) {
    const params = { ...base, ...over };
    const bs = blackScholes(params);
    near(binomialPrice({ ...params, steps: 800, type: "call" }).price, bs.call, 0.03, `call ${JSON.stringify(over)}`);
    near(binomialPrice({ ...params, steps: 800, type: "put" }).price, bs.put, 0.03, `put ${JSON.stringify(over)}`);
  }
});

test("put-call parity holds exactly in the European tree", () => {
  for (const steps of [1, 3, 17, 100]) {
    for (const over of [{}, { spot: 85, strike: 110 }, { rate: 0.1, volatility: 0.35 }]) {
      const params = { ...base, ...over, steps };
      const c = binomialPrice({ ...params, type: "call" }).price;
      const p = binomialPrice({ ...params, type: "put" }).price;
      near(c - p, params.spot - params.strike * Math.exp(-params.rate * params.time), 1e-9,
        `parity steps=${steps} ${JSON.stringify(over)}`);
    }
  }
});

test("one-step replication: delta shares + cash match both child values and price", () => {
  for (const type of ["call", "put"]) {
    const r = binomialPrice({ ...base, type, steps: 25 });
    const grownCash = r.cash / r.discount;
    near(r.delta * base.spot * r.u + grownCash, r.upValue, 1e-9, `${type} up replication`);
    near(r.delta * base.spot * r.d + grownCash, r.downValue, 1e-9, `${type} down replication`);
    near(r.delta * base.spot + r.cash, r.price, 1e-9, `${type} portfolio cost = price`);
  }
  const call = binomialPrice(base), put = binomialPrice({ ...base, type: "put" });
  assert.ok(call.delta > 0 && call.delta < 1 && call.cash < 0, "call: long shares, borrowed cash");
  assert.ok(put.delta < 0 && put.delta > -1 && put.cash > 0, "put: short shares, lent cash");
  near(call.delta - put.delta, 1, 1e-9, "delta parity");
});

test("tree values agree with rolling price; terminal nodes are payoffs", () => {
  const params = { ...base, steps: 6, type: "put", american: true };
  const tree = buildTree(params);
  near(tree.levels[0][0].value, binomialPrice(params).price, 1e-12, "tree root");
  for (const node of tree.levels[6]) near(node.value, payoff("put", node.spot, 100), 1e-12, "terminal payoff");
  // Recombining: up-then-down spot equals down-then-up (single node), spots ordered.
  const spots = tree.levels[4].map(n => n.spot);
  assert.ok(spots.every((s, i) => i === 0 || s > spots[i - 1]));
});

test("American put >= European put, with a real early-exercise premium deep ITM", () => {
  const params = { ...base, spot: 70, type: "put", steps: 200 };
  const eu = binomialPrice(params).price;
  const am = binomialPrice({ ...params, american: true });
  assert.ok(am.price > eu + 0.5, `premium ${am.price - eu}`);
  assert.ok(am.exerciseNodes > 0);
  assert.ok(am.price >= 30 - 1e-9, "at least intrinsic value");
});

test("American call (no dividends) equals European call", () => {
  for (const over of [{}, { spot: 150 }, { rate: 0.12 }]) {
    const params = { ...base, ...over, steps: 100 };
    near(binomialPrice({ ...params, american: true }).price,
      binomialPrice(params).price, 1e-9, `American call ${JSON.stringify(over)}`);
  }
});

test("price increases with volatility and (for calls) with rate; delta -> BS delta", () => {
  assert.ok(binomialPrice({ ...base, volatility: 0.4 }).price > binomialPrice(base).price);
  assert.ok(binomialPrice({ ...base, rate: 0.1 }).price > binomialPrice(base).price);
  near(binomialPrice({ ...base, steps: 500 }).delta, blackScholes(base).delta, 0.01, "delta limit");
});

test("convergence series ends near Black-Scholes", () => {
  const series = convergence(base, [1, 2, 5, 10, 50, 200]);
  assert.equal(series.length, 6);
  near(series.at(-1).price, blackScholes(base).call, 0.05, "series tail");
});

test("invalid inputs and arbitrage calibration are rejected", () => {
  assert.throws(() => binomialPrice({ ...base, steps: 0 }), /Steps/);
  assert.throws(() => binomialPrice({ ...base, spot: -1 }), /Spot/);
  assert.throws(() => binomialPrice({ ...base, type: "straddle" }), /Type/);
  assert.throws(() => buildTree({ ...base, steps: 100 }), /60 steps/);
  // Tiny vol + high rate + one big step: p would exceed 1.
  assert.throws(() => binomialPrice({ ...base, volatility: 0.01, rate: 0.5, steps: 1 }), /Risk-neutral/);
});
