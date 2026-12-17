import test from "node:test";
import assert from "node:assert/strict";
import { merton, spreadCurve, payoffAtMaturity, normalCdf } from "../src/lib/merton.js";

const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;
const base = { firmValue: 100, face: 70, rate: 0.03, volatility: 0.25, time: 5, drift: 0.08 };

test("normalCdf matches known values", () => {
  assert.ok(near(normalCdf(0), 0.5, 1e-7));
  assert.ok(near(normalCdf(1.96), 0.9750021, 1e-6));
  assert.ok(near(normalCdf(-1), 1 - normalCdf(1), 1e-12));
});

test("equity + risky debt = firm value across the parameter grid", () => {
  for (const face of [10, 40, 70, 100, 130, 200])
    for (const volatility of [0.02, 0.15, 0.25, 0.6, 1.2])
      for (const time of [0.1, 1, 5, 15]) {
        const m = merton({ ...base, face, volatility, time });
        assert.ok(near(m.equity + m.debt, 100, 1e-9), `face=${face} vol=${volatility} T=${time}`);
        assert.ok(m.equity >= 0 && m.debt >= 0 && m.debt <= 100);
      }
});

test("risky debt is risk-free debt minus a nonnegative default put; spread >= 0", () => {
  for (const face of [10, 70, 100, 150])
    for (const volatility of [0.05, 0.25, 0.8])
      for (const time of [0.25, 2, 10]) {
        const m = merton({ ...base, face, volatility, time });
        assert.ok(m.debt <= m.riskFreeDebt + 1e-9);
        assert.ok(m.defaultPut >= -1e-9);
        assert.ok(near(m.debt + m.defaultPut, m.riskFreeDebt, 1e-9));
        assert.ok(m.spread >= 0 && near(m.yield, m.rate + m.spread, 1e-12));
        // Spread definition inverts back to the debt price.
        assert.ok(near(m.riskFreeDebt * Math.exp(-m.spread * time), m.debt, 1e-7));
      }
});

test("payoffs at maturity split the firm exactly", () => {
  for (const vt of [0, 30, 70, 71, 200]) {
    const p = payoffAtMaturity(vt, 70);
    assert.equal(p.equity + p.debt, vt);
    assert.equal(p.equity, Math.max(vt - 70, 0));
    assert.equal(p.debt, Math.min(vt, 70));
  }
});

test("quasi-debt ratio and d1/d2 agree with the textbook forms", () => {
  const m = merton(base);
  assert.ok(near(m.quasiDebtRatio, 70 * Math.exp(-0.03 * 5) / 100, 1e-12));
  const d1 = (Math.log(100 / 70) + (0.03 + 0.5 * 0.25 ** 2) * 5) / (0.25 * Math.sqrt(5));
  assert.ok(near(m.d1, d1, 1e-12));
  assert.ok(near(m.d2, d1 - 0.25 * Math.sqrt(5), 1e-12));
  // Debt formula in Merton's factored form: D e^{-rT} [N(d2) + (1/d) N(-d1)].
  const factored = m.riskFreeDebt * (normalCdf(m.d2) + normalCdf(-m.d1) / m.quasiDebtRatio);
  assert.ok(near(m.debt, factored, 1e-7));
  // Spread formula: -(1/T) ln[N(d2) + (1/d) N(-d1)].
  assert.ok(near(m.spread, -Math.log(normalCdf(m.d2) + normalCdf(-m.d1) / m.quasiDebtRatio) / 5, 1e-9));
});

test("default probabilities are probabilities; physical < risk-neutral when mu > r", () => {
  const m = merton(base);
  assert.ok(m.pdRiskNeutral > 0 && m.pdRiskNeutral < 1);
  assert.ok(m.pdPhysical > 0 && m.pdPhysical < m.pdRiskNeutral);
  assert.ok(near(m.pdRiskNeutral, normalCdf(-m.d2), 1e-12));
  assert.ok(near(m.pdPhysical, normalCdf(-m.distanceToDefault), 1e-12));
  const dd = (Math.log(100 / 70) + (0.08 - 0.5 * 0.25 ** 2) * 5) / (0.25 * Math.sqrt(5));
  assert.ok(near(m.distanceToDefault, dd, 1e-12));
  // mu = r makes the two measures coincide.
  const same = merton({ ...base, drift: 0.03 });
  assert.ok(near(same.pdPhysical, same.pdRiskNeutral, 1e-12));
  assert.ok(m.recoveryRate > 0 && m.recoveryRate < 1);
});

test("spread rises with leverage and with asset volatility", () => {
  const byFace = [30, 50, 70, 90, 110].map(face => merton({ ...base, face }).spread);
  for (let i = 1; i < byFace.length; i++) assert.ok(byFace[i] > byFace[i - 1]);
  const byVol = [0.05, 0.15, 0.25, 0.4, 0.7].map(volatility => merton({ ...base, volatility }).spread);
  for (let i = 1; i < byVol.length; i++) assert.ok(byVol[i] > byVol[i - 1]);
  // Equity, a call, also gains from volatility -- at the debtholders' expense.
  const eq = [0.05, 0.25, 0.7].map(volatility => merton({ ...base, volatility }).equity);
  assert.ok(eq[1] > eq[0] && eq[2] > eq[1]);
});

test("spread term structure humps for a moderately levered firm", () => {
  const curve = spreadCurve(base, [0.25, 1, 3, 5, 10, 20]);
  const s = curve.map(row => row.spread);
  assert.ok(s[0] < s[2] && s[2] <= s[3] + 1e-4); // rises from the short end
  assert.ok(s[3] > s[5]);                          // and falls at the long end: a hump
  assert.ok(Math.max(...s) > 0.01);                // economically material, >100bp
});

test("safe firm: upward-sloping spreads; distressed firm: downward-sloping", () => {
  const safe = spreadCurve({ ...base, face: 40 }, [1, 5, 10]).map(r => r.spread);
  assert.ok(safe[0] < safe[1] && safe[1] < safe[2]);
  const distressed = spreadCurve({ ...base, face: 110 }, [0.25, 1, 5, 10]).map(r => r.spread);
  for (let i = 1; i < distressed.length; i++) assert.ok(distressed[i] < distressed[i - 1]);
});

test("limits: no leverage or no volatility means no spread", () => {
  assert.ok(merton({ ...base, face: 1 }).spread < 1e-6);
  const noVol = merton({ ...base, volatility: 0 });
  assert.equal(noVol.spread, 0);
  assert.ok(near(noVol.equity, 100 - 70 * Math.exp(-0.15), 1e-9));
  assert.equal(noVol.pdRiskNeutral, 0);
  // Deep distress with no volatility: equity worthless, debt is the firm.
  const bust = merton({ ...base, face: 200, volatility: 0 });
  assert.equal(bust.equity, 0);
  assert.equal(bust.debt, 100);
  assert.ok(bust.spread > 0);
});

test("limits: maturity zero pays the terminal split; long maturity spread decays", () => {
  const now = merton({ ...base, time: 0 });
  assert.equal(now.equity, 30);
  assert.equal(now.debt, 70);
  const long = spreadCurve(base, [5, 30, 60]).map(r => r.spread);
  assert.ok(long[1] < long[0] && long[2] < long[1]);
});

test("higher risk-free rate lowers the spread (quasi-debt ratio falls)", () => {
  const byRate = [0, 0.03, 0.08].map(rate => merton({ ...base, rate }).spread);
  assert.ok(byRate[0] > byRate[1] && byRate[1] > byRate[2]);
});

test("invalid inputs are rejected", () => {
  assert.throws(() => merton({ ...base, firmValue: 0 }));
  assert.throws(() => merton({ ...base, face: -5 }));
  assert.throws(() => merton({ ...base, volatility: -0.1 }));
  assert.throws(() => merton({ ...base, time: -1 }));
  assert.throws(() => spreadCurve(base, []));
});
