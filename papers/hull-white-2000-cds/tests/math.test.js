import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cdsValuation, binaryCdsValuation, bondImpliedHazard, workedExample,
  equation12Estimate, paperTable3Densities, paperZeroCouponExample, paperCaseA,
} from '../src/lib/cds.js';

const base = { hazard: 0.027, recovery: 0.30, maturity: 5, rate: 0.05, frequency: 4 };
const near = (a, b, tolerance = 1e-9) => assert.ok(Math.abs(a - b) <= tolerance, `${a} differs from ${b} by more than ${tolerance}`);
// Basis points, for spread comparisons.
const nearBp = (a, b, bp = 2) => near(a * 10000, b * 10000, bp);

test('par-spread identity: spread times risky annuity equals protection leg', () => {
  for (const hazard of [0, 0.005, 0.027, 0.1, 0.2])
    for (const recovery of [0, 0.3, 0.8, 1])
      for (const maturity of [0.25, 1, 5, 10])
        for (const rate of [0, 0.05, 0.1])
          for (const frequency of [1, 2, 4]) {
            if (Math.abs(Math.round(maturity * frequency) - maturity * frequency) > 1e-9) continue;
            const value = cdsValuation({ hazard, recovery, maturity, rate, frequency });
            near(value.spread * value.riskyAnnuity, value.protectionLeg, 1e-12);
            assert.ok(value.riskyAnnuity > 0);
            assert.ok(value.spread >= 0);
          }
});

test('flat-curve limit: par spread is close to hazard times loss given default', () => {
  // With continuous premium payments the spread would be exactly lambda (1 - R).
  // Quarterly payments and discounting leave a small timing premium, bounded here.
  let worst = 0;
  for (const hazard of [0.005, 0.027, 0.1])
    for (const recovery of [0, 0.3, 0.8])
      for (const maturity of [1, 5, 10])
        for (const rate of [0, 0.05, 0.1]) {
          const value = cdsValuation({ hazard, recovery, maturity, rate, frequency: 4 });
          const limit = hazard * (1 - recovery);
          worst = Math.max(worst, Math.abs(value.spread - limit) / limit);
        }
  assert.ok(worst < 0.02, `worst relative deviation from lambda (1 - R) is ${(worst * 100).toFixed(2)}%`);
});

test('limiting cases: no hazard or full recovery means no spread', () => {
  near(cdsValuation({ ...base, hazard: 0 }).spread, 0);
  near(cdsValuation({ ...base, recovery: 1 }).spread, 0);
  near(cdsValuation({ ...base, hazard: 0 }).protectionLeg, 0);
  near(cdsValuation({ ...base, recovery: 1 }).protectionLeg, 0);
  // Short maturity: the spread approaches lambda (1 - R) from above by < 2%.
  const short = cdsValuation({ ...base, maturity: 0.25 });
  const limit = base.hazard * (1 - base.recovery);
  assert.ok(short.spread > limit && short.spread < limit * 1.02);
  // Survival probability is exp(-lambda T) and falls with hazard and maturity.
  near(cdsValuation(base).survival, Math.exp(-0.027 * 5));
  assert.ok(cdsValuation({ ...base, hazard: 0.1 }).survival < cdsValuation(base).survival);
  assert.ok(cdsValuation({ ...base, maturity: 10 }).survival < cdsValuation(base).survival);
});

test('spread rises with hazard, falls with recovery; rate and maturity effects are small', () => {
  const start = cdsValuation(base).spread;
  assert.ok(cdsValuation({ ...base, hazard: 0.05 }).spread > start);
  assert.ok(cdsValuation({ ...base, recovery: 0.5 }).spread < start);
  // With a constant hazard and a flat rate the par spread is almost independent
  // of maturity: the 5-year and 10-year spreads agree to a fraction of a bp.
  nearBp(cdsValuation({ ...base, maturity: 10 }).spread, start, 0.5);
  // A higher risk-free rate raises the spread slightly at these parameters:
  // discounting shortens the premium leg (paid over the whole life) more than
  // the protection leg (defaults are survival-weighted toward earlier dates).
  assert.ok(cdsValuation({ ...base, rate: 0 }).spread < start);
  assert.ok(cdsValuation({ ...base, rate: 0.08 }).spread > start);
});

test('paper p. 5 zero-coupon example: default probability is 2.47%', () => {
  const example = paperZeroCouponExample();
  near(example.treasuryPrice, 77.8801, 1e-4);
  near(example.corporatePrice, 75.9572, 1e-4);
  near(example.priceGap, 1.9229, 1e-4);
  near(example.defaultProbability, 0.0247, 1e-4);
});

test('bond-implied hazard inverts the paper p. 5 bond at every recovery', () => {
  const bond = { treasuryYield: 0.05, corporateYield: 0.055, maturity: 5 };
  const atZero = bondImpliedHazard({ ...bond, recovery: 0 });
  near(atZero.defaultProbability, 0.0247, 1e-4);
  near(atZero.hazard, 0.005, 1e-4);
  // Recovery insensitivity: the same bond price implies a much higher hazard
  // as the assumed recovery rises, while the CDS spread barely moves.
  const spreads = [];
  const hazards = [];
  for (const recovery of [0, 0.3, 0.5]) {
    const implied = bondImpliedHazard({ ...bond, recovery });
    hazards.push(implied.hazard);
    spreads.push(cdsValuation({ hazard: implied.hazard, recovery, maturity: 5, rate: 0.05, frequency: 4 }).spread);
  }
  assert.ok(hazards[2] > 2 * hazards[0], `hazard only rises ${hazards[2] / hazards[0]}x from R=0 to R=0.5`);
  near(hazards[1], 0.00718, 1e-4);
  const move = (Math.max(...spreads) - Math.min(...spreads)) / spreads[0];
  assert.ok(move < 0.02, `spread moves ${(move * 100).toFixed(2)}% while recovery goes 0 to 50%`);
  nearBp(spreads[0], 0.00503, 2);
  nearBp(spreads[1], 0.00506, 2);
  nearBp(spreads[2], 0.00510, 2);
  // A bond priced at or above its Treasury has no implied default risk.
  near(bondImpliedHazard({ treasuryYield: 0.05, corporateYield: 0.05, maturity: 5, recovery: 0.3 }).hazard, 0);
  // A recovery assumption that would need a default probability of 1 is rejected.
  // (The paper's own bond cannot reach that bound inside the 0-95% recovery
  // range, so a wide-spread bond is used for the check.)
  assert.throws(() => bondImpliedHazard({ treasuryYield: 0.05, corporateYield: 0.5, maturity: 5, recovery: 0.9 }), /too high/);
});

test('binary CDS spread is far more recovery-sensitive than the vanilla spread', () => {
  const bond = { treasuryYield: 0.05, corporateYield: 0.055, maturity: 5 };
  const vanilla = [];
  const binary = [];
  for (const recovery of [0, 0.3, 0.5]) {
    const { hazard } = bondImpliedHazard({ ...bond, recovery });
    const params = { hazard, recovery, maturity: 5, rate: 0.05, frequency: 4 };
    vanilla.push(cdsValuation(params).spread);
    binary.push(binaryCdsValuation(params).spread);
  }
  // At zero recovery the two contracts coincide; at 50% recovery the binary
  // spread is roughly double its zero-recovery value while the vanilla spread
  // has barely moved (paper Figure 2 versus Figure 1).
  near(binary[0], vanilla[0], 1e-9);
  assert.ok(binary[2] > 1.9 * binary[0], `binary spread only rises ${binary[2] / binary[0]}x`);
  assert.ok(vanilla[2] < 1.02 * vanilla[0]);
  assert.ok(binary[2] > vanilla[2]);
});

test('paper Table 3 densities are reconstructed from Table 2 bond data', () => {
  const paperNoDefault = [0.0220, 0.0245, 0.0269, 0.0292, 0.0315, 0.0295];
  const paperFaceAccrued = [0.0219, 0.0242, 0.0264, 0.0285, 0.0305, 0.0279];
  const noDefault = paperTable3Densities('no-default-value');
  const faceAccrued = paperTable3Densities('face-plus-accrued');
  assert.equal(noDefault.length, 6);
  assert.equal(faceAccrued.length, 6);
  for (let i = 0; i < 6; i++) {
    near(noDefault[i], paperNoDefault[i], 1e-4);
    // The face-plus-accrued column is reproduced to within 0.0001, the paper's
    // own rounding; see docs/paper-analysis.md.
    near(faceAccrued[i], paperFaceAccrued[i], 2e-4);
    assert.ok(noDefault[i] > 0 && faceAccrued[i] > 0);
  }
  // The two claim assumptions give similar densities, as the paper notes (p. 10).
  for (let i = 0; i < 6; i++)
    assert.ok(Math.abs(noDefault[i] - faceAccrued[i]) < 0.002);
  assert.throws(() => paperTable3Densities('other'), /Claim/);
});

test('paper Case A: equation (9) gives the 1.944% five-year spread', () => {
  const caseA = paperCaseA();
  nearBp(caseA.spread, 0.01944, 2);
  nearBp(caseA.equation12, 0.01945, 1);
  near(caseA.survival, 0.8685, 1e-3);
});

test('equation (12) shortcut matches the paper arithmetic', () => {
  near(equation12Estimate({ parYieldSpread: 0.02, recovery: 0.3, avgAccrualReference: 0.025, avgAccrualPar: 0.0175 }), 0.019445, 1e-6);
  // With no accrued interest anywhere the shortcut is exact: s = s*.
  near(equation12Estimate({ parYieldSpread: 0.02, recovery: 0.3, avgAccrualReference: 0, avgAccrualPar: 0 }), 0.02, 1e-12);
});

test('paper pp. 3-4 worked example: $100m notional at 90 bp', () => {
  const deal = workedExample({ notional: 100_000_000, spread: 0.009, defaultTime: 3.5, postDefaultPrice: 35 });
  near(deal.annualPremium, 900_000, 1e-6);
  assert.equal(deal.fullPayments, 3);
  near(deal.premiumsPaid, 2_700_000, 1e-6);
  near(deal.accrual, 450_000, 1e-6);
  near(deal.payoff, 65_000_000, 1e-6);
  // No default before the first payment date: no premiums, only accrual.
  const early = workedExample({ notional: 100_000_000, spread: 0.009, defaultTime: 0.25, postDefaultPrice: 35 });
  near(early.premiumsPaid, 0, 1e-9);
  near(early.accrual, 225_000, 1e-6);
  // A bond worth par after default pays nothing.
  near(workedExample({ notional: 100_000_000, spread: 0.009, defaultTime: 3.5, postDefaultPrice: 100 }).payoff, 0, 1e-9);
});

test('invalid CDS inputs fail explicitly', () => {
  for (const [key, value] of [['hazard', -0.01], ['hazard', NaN], ['recovery', 1.1], ['maturity', 0], ['rate', Infinity], ['frequency', 3.5]])
    assert.throws(() => cdsValuation({ ...base, [key]: value }), /must be finite|frequency|Maturity/);
  assert.throws(() => cdsValuation({ ...base, maturity: 5.1 }), /whole number of payment periods/);
  assert.throws(() => workedExample({ notional: 0, spread: 0.009, defaultTime: 3.5, postDefaultPrice: 35 }), /Notional/);
  assert.throws(() => workedExample({ notional: 100, spread: 0.009, defaultTime: 6, postDefaultPrice: 35 }), /Default time/);
});
