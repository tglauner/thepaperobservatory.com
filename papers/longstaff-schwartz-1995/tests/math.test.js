import test from 'node:test';
import assert from 'node:assert/strict';
import { normCdf, riskFreePrice, effectiveVol, survivalProb, riskyZeroPrice, creditSpreadBp, spreadCurve, floatingPrice, discountMarginBp, duration, riskFreeDuration } from '../src/lib/credit.js';

const base = { leverage: 2, sigma: 0.25, rho: 0, r: 0.05, T: 5, writedown: 0.5 };

test('normCdf is a CDF', () => {
  assert.ok(Math.abs(normCdf(0) - 0.5) < 1e-6);
  assert.ok(normCdf(2) > 0.97 && normCdf(-2) < 0.03);
});
test('survival falls with maturity, volatility and leverage pressure', () => {
  assert.ok(survivalProb({ ...base, T: 1 }) > survivalProb({ ...base, T: 10 }));
  assert.ok(survivalProb({ ...base, sigma: 0.15 }) > survivalProb({ ...base, sigma: 0.4 }));
  assert.ok(survivalProb({ ...base, leverage: 4 }) > survivalProb({ ...base, leverage: 1.2 }));
});
test('higher rate level lowers default risk and the spread (paper Fig. 4)', () => {
  assert.ok(creditSpreadBp({ ...base, r: 0.02 }) > creditSpreadBp({ ...base, r: 0.08 }));
});
test('spread widens as correlation rises (paper Fig. 6, ~27bp for rho -0.5 to +0.5 at 8y)', () => {
  const lo = creditSpreadBp({ ...base, rho: -0.5, T: 8 });
  const hi = creditSpreadBp({ ...base, rho: 0.5, T: 8 });
  assert.ok(hi > lo);
  assert.ok(hi - lo > 10 && hi - lo < 60, `swing ${hi - lo}bp`);
  assert.ok(effectiveVol({ sigma: 0.25, rho: 0.5, T: 8 }) > effectiveVol({ sigma: 0.25, rho: -0.5, T: 8 }));
});
test('spread term structure humps: rises then falls', () => {
  const curve = spreadCurve(base);
  const peak = Math.max(...curve.map(x => x.spreadBp));
  assert.ok(curve[0].spreadBp < peak);
  assert.ok(curve.at(-1).spreadBp < peak);
});
test('more writedown (lower priority) widens the spread', () => {
  assert.ok(creditSpreadBp({ ...base, writedown: 0.9 }) > creditSpreadBp({ ...base, writedown: 0.1 }));
});
test('risky price is below risk-free and falls as spread widens', () => {
  assert.ok(riskyZeroPrice(base) < 100 * riskFreePrice(base));
  assert.ok(riskyZeroPrice({ ...base, sigma: 0.4 }) < riskyZeroPrice(base));
});
test('floating note keeps credit risk, sheds rate duration', () => {
  assert.ok(floatingPrice(base) < 100 && floatingPrice(base) > riskyZeroPrice(base));
  assert.ok(discountMarginBp(base) > 0);
  assert.ok(Math.abs(duration(base, 'floating')) < Math.abs(duration(base)));
});
test('risky duration is shorter than risk-free duration', () => {
  assert.ok(duration(base) < riskFreeDuration(base));
  assert.ok(duration(base) > 0);
});
test('near-barrier debt can have near-zero or negative duration', () => {
  const d = duration({ leverage: 1.05, sigma: 0.35, rho: 0.3, r: 0.05, T: 2, writedown: 0.9 });
  assert.ok(d < 0.5, `duration ${d}`);
});
test('safe firm has near-zero spread', () => {
  assert.ok(creditSpreadBp({ ...base, leverage: 8, sigma: 0.12 }) < 5);
});
test('spread is non-negative across the parameter box', () => {
  for (const rho of [-0.8, 0, 0.8]) for (const T of [0.5, 3, 10])
    assert.ok(creditSpreadBp({ ...base, rho, T }) >= 0);
});
