// Cox, Ross & Rubinstein (1979) binomial model, with a Black-Scholes limit
// for comparison (normal CDF / formula adapted from papers/black-scholes).
const ROOT_TWO_PI = Math.sqrt(2 * Math.PI);

export function normalCdf(x) {
  if (Number.isNaN(x)) throw new Error("Normal input must be a number.");
  if (x === Infinity) return 1;
  if (x === -Infinity) return 0;
  const z = Math.abs(x);
  const t = 1 / (1 + 0.2316419 * z);
  const tail = Math.exp(-z * z / 2) / ROOT_TWO_PI * t *
    (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x >= 0 ? 1 - tail : tail;
}

function bounded(name, value, min, max) {
  if (!Number.isFinite(value) || value < min || value > max)
    throw new Error(`${name} must be finite and between ${min} and ${max}.`);
}

export function validate(p) {
  bounded("Spot", p.spot, 1e-8, 1e9);
  bounded("Strike", p.strike, 1e-8, 1e9);
  bounded("Rate", p.rate, -1, 1);
  bounded("Volatility", p.volatility, 1e-8, 3);
  bounded("Time", p.time, 1e-8, 100);
  if (!Number.isInteger(p.steps) || p.steps < 1 || p.steps > 5000)
    throw new Error("Steps must be an integer from 1 to 5000.");
  if (p.type !== "call" && p.type !== "put") throw new Error("Type must be call or put.");
}

export function payoff(type, spot, strike) {
  return type === "call" ? Math.max(spot - strike, 0) : Math.max(strike - spot, 0);
}

// CRR calibration: u = exp(sigma sqrt(dt)), d = 1/u,
// p = (exp(r dt) - d) / (u - d)  (risk-neutral up probability).
export function crrParameters({ rate, volatility, time, steps }) {
  const dt = time / steps;
  const u = Math.exp(volatility * Math.sqrt(dt));
  const d = 1 / u;
  const growth = Math.exp(rate * dt);
  const p = (growth - d) / (u - d);
  if (!(p > 0 && p < 1))
    throw new Error("Risk-neutral probability outside (0,1): volatility too small for this rate and step size (arbitrage in the tree).");
  return { dt, u, d, p, growth, discount: Math.exp(-rate * dt) };
}

// Full recombining tree (levels[step][ups] = {spot, value, intrinsic, exercise}).
// Only call with modest steps; use binomialPrice for large step counts.
export function buildTree(params) {
  validate(params);
  if (params.steps > 60) throw new Error("Tree display is limited to 60 steps; use binomialPrice for more.");
  const { spot, strike, type, american = false } = params;
  const { dt, u, d, p, discount } = crrParameters(params);
  const levels = [];
  for (let i = 0; i <= params.steps; i++) {
    const row = [];
    for (let j = 0; j <= i; j++) { // j = number of up moves
      const s = spot * u ** j * d ** (i - j);
      row.push({ spot: s, value: 0, intrinsic: payoff(type, s, strike), exercise: false });
    }
    levels.push(row);
  }
  for (const node of levels[params.steps]) node.value = node.intrinsic;
  for (let i = params.steps - 1; i >= 0; i--) {
    for (let j = 0; j <= i; j++) {
      const node = levels[i][j];
      const continuation = discount * (p * levels[i + 1][j + 1].value + (1 - p) * levels[i + 1][j].value);
      if (american && node.intrinsic > continuation) { node.value = node.intrinsic; node.exercise = true; }
      else node.value = continuation;
    }
  }
  return { levels, ...crrParameters(params), dt };
}

// Backward induction on a rolling array: O(steps^2) time, O(steps) memory.
// Also captures the two first-step child values (level 1) for the hedge.
function rolling(params) {
  const { spot, strike, type, american = false, steps } = params;
  const { u, d, p, discount } = crrParameters(params);
  let values = Array.from({ length: steps + 1 }, (_, j) =>
    payoff(type, spot * u ** j * d ** (steps - j), strike));
  let exerciseNodes = 0, level1 = null;
  if (steps === 1) level1 = [values[0], values[1]]; // [down, up]
  for (let i = steps - 1; i >= 0; i--) {
    const next = new Array(i + 1);
    for (let j = 0; j <= i; j++) {
      const continuation = discount * (p * values[j + 1] + (1 - p) * values[j]);
      if (american) {
        const intrinsic = payoff(type, spot * u ** j * d ** (i - j), strike);
        if (intrinsic > continuation) { next[j] = intrinsic; exerciseNodes++; continue; }
      }
      next[j] = continuation;
    }
    values = next;
    if (i === 1) level1 = values;
  }
  return { price: values[0], exerciseNodes, downValue: level1[0], upValue: level1[1] };
}

export function binomialPrice(params) {
  validate(params);
  const { spot } = params;
  const { u, d, discount } = crrParameters(params);
  const { price, exerciseNodes, upValue, downValue } = rolling(params);
  const values = [price];
  const delta = (upValue - downValue) / (spot * u - spot * d);
  const cash = discount * (upValue - delta * spot * u);
  return {
    price: values[0], ...crrParameters(params),
    delta, cash, upValue, downValue, exerciseNodes,
  };
}

export function blackScholes({ spot, strike, rate, volatility, time }) {
  bounded("Spot", spot, 0, 1e9); bounded("Strike", strike, 1e-8, 1e9);
  bounded("Rate", rate, -1, 1); bounded("Volatility", volatility, 0, 3);
  bounded("Time", time, 0, 100);
  const bond = strike * Math.exp(-rate * time);
  if (time === 0 || volatility === 0 || spot === 0) {
    const intrinsic = spot - bond;
    return { call: Math.max(intrinsic, 0), put: Math.max(-intrinsic, 0),
      delta: intrinsic > 0 ? 1 : intrinsic < 0 ? 0 : 0.5, d1: null, d2: null };
  }
  const rootTime = Math.sqrt(time);
  const d1 = (Math.log(spot / strike) + (rate + volatility ** 2 / 2) * time) / (volatility * rootTime);
  const d2 = d1 - volatility * rootTime;
  return {
    call: Math.max(0, spot * normalCdf(d1) - bond * normalCdf(d2)),
    put: Math.max(0, bond * normalCdf(-d2) - spot * normalCdf(-d1)),
    delta: normalCdf(d1), d1, d2,
  };
}

// Price at each step count in `stepCounts`, for the convergence chart.
export function convergence(params, stepCounts) {
  return stepCounts.map(steps => ({ steps, price: binomialPrice({ ...params, steps }).price }));
}
