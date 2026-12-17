import test from "node:test";
import assert from "node:assert/strict";
import {
  twoBondModel, valueAtRisk, expectedShortfall, expectedLoss,
  tailConditionalExpectation, capitalComparison, axiomChecks,
  COHERENCE, spectralWeightES, normalizeDistribution,
} from "../src/lib/risk.js";

const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;

test("default model: two independent 4% bonds, $100 loss each", () => {
  const m = twoBondModel();
  assert.ok(near(m.p11, 0.0016));
  assert.ok(near(m.p10, 0.0384));
  assert.ok(near(m.p00, 0.9216));
  assert.deepEqual(m.combined.map(a => a.loss), [0, 100, 200]);
  assert.ok(near(m.combined[1].prob, 0.0768));
  assert.ok(near(expectedLoss(m.single), 4));
  assert.ok(near(expectedLoss(m.combined), 8));
});

test("VaR counterexample: 95% VaR is $0 alone but $100 combined", () => {
  const m = twoBondModel({ p: 0.04, corr: 0 });
  // P(no default) = 96% >= 95%, so each standalone 95% VaR is zero...
  assert.equal(valueAtRisk(m.single, 0.95), 0);
  // ...but P(neither defaults) = 92.16% < 95%, so the merged book needs $100.
  assert.equal(valueAtRisk(m.combined, 0.95), 100);
  const cmp = capitalComparison(m, 0.95).var;
  assert.equal(cmp.sumSingles, 0);
  assert.equal(cmp.combined, 100);
  assert.equal(cmp.diversificationBenefit, -100);
  assert.equal(cmp.subadditiveHere, false);
});

test("perfect correlation removes the VaR violation (both default together)", () => {
  const m = twoBondModel({ p: 0.04, corr: 1 });
  assert.ok(near(m.p11, 0.04));
  assert.ok(near(m.p10, 0));
  assert.equal(valueAtRisk(m.combined, 0.95), 0); // P(loss 0) = 96%
  assert.equal(capitalComparison(m, 0.95).var.subadditiveHere, true);
});

test("raising default probability past 1-alpha restores VaR subadditivity here", () => {
  const m = twoBondModel({ p: 0.08, corr: 0 });
  assert.equal(valueAtRisk(m.single, 0.95), 100);
  assert.equal(valueAtRisk(m.combined, 0.95), 100); // P(0)=84.64%, P(<=100)=99.36%
  assert.equal(capitalComparison(m, 0.95).var.diversificationBenefit, 100);
});

test("correlation is clamped to the Bernoulli-feasible range", () => {
  const m = twoBondModel({ p: 0.04, corr: -0.5 });
  assert.ok(near(m.p11, 0));
  assert.ok(near(m.effectiveCorr, -0.04 / 0.96, 1e-12));
  assert.ok(m.combined.every(a => a.prob >= 0));
});

test("ES numbers in the counterexample: $80 alone, $103.20 combined", () => {
  const m = twoBondModel({ p: 0.04, corr: 0 });
  // Single: quantile is 0 up to u=0.96 then 100: ES = 0.04*100/0.05 = 80.
  assert.ok(near(expectedShortfall(m.single, 0.95), 80));
  // Combined: (0.0484*100 + 0.0016*200)/0.05 = 103.2.
  assert.ok(near(expectedShortfall(m.combined, 0.95), 103.2));
  const cmp = capitalComparison(m, 0.95).es;
  assert.ok(near(cmp.sumSingles, 160));
  assert.ok(near(cmp.diversificationBenefit, 56.8));
  assert.equal(cmp.subadditiveHere, true);
});

test("ES is subadditive and dominates VaR across the slider grid", () => {
  for (const p of [0.005, 0.01, 0.02, 0.04, 0.06, 0.1]) {
    for (const corr of [-0.2, 0, 0.3, 0.7, 1]) {
      for (const alpha of [0.9, 0.95, 0.99]) {
        const m = twoBondModel({ p, corr });
        const cmp = capitalComparison(m, alpha);
        assert.ok(cmp.es.combined <= cmp.es.sumSingles + 1e-9, `ES p=${p} corr=${corr} a=${alpha}`);
        assert.ok(expectedShortfall(m.combined, alpha) >= valueAtRisk(m.combined, alpha) - 1e-9);
        assert.ok(expectedShortfall(m.single, alpha) >= valueAtRisk(m.single, alpha) - 1e-9);
      }
    }
  }
});

test("paper's TCE differs from ES on atoms (why ES splits the atom)", () => {
  const m = twoBondModel({ p: 0.04, corr: 0 });
  // VaR95(single)=0, so TCE = E[L | L>=0] = E[L] = 4: it sees no tail at all.
  assert.ok(near(tailConditionalExpectation(m.single, 0.95), 4));
  assert.ok(near(expectedShortfall(m.single, 0.95), 80));
});

test("coherence axioms hold numerically for ES, mean and worst case", () => {
  const m = twoBondModel({ p: 0.04, corr: 0 });
  for (const kind of ["es", "mean", "worst"]) {
    const checks = axiomChecks(kind, m, 0.95);
    for (const [axiom, check] of Object.entries(checks)) {
      assert.equal(check.holds, true, `${kind} ${axiom}`);
    }
    assert.equal(COHERENCE[kind].coherent, true);
  }
});

test("VaR passes T, PH, M but fails S — in the example and in general", () => {
  const m = twoBondModel({ p: 0.04, corr: 0 });
  const checks = axiomChecks("var", m, 0.95);
  assert.equal(checks.translation.holds, true);
  assert.equal(checks.positiveHomogeneity.holds, true);
  assert.equal(checks.monotonicity.holds, true);
  assert.equal(checks.subadditivity.holds, false);
  assert.deepEqual(
    [COHERENCE.var.translation, COHERENCE.var.subadditivity,
     COHERENCE.var.positiveHomogeneity, COHERENCE.var.monotonicity],
    [true, false, true, true],
  );
  assert.equal(COHERENCE.var.coherent, false);
});

test("translation invariance: $25 cash cuts ES capital by exactly $25", () => {
  const m = twoBondModel();
  const checks = axiomChecks("es", m, 0.95);
  assert.ok(near(checks.translation.before, 103.2));
  assert.ok(near(checks.translation.after, 78.2));
});

test("positive homogeneity and monotonicity numbers for ES", () => {
  const m = twoBondModel();
  const checks = axiomChecks("es", m, 0.95);
  assert.ok(near(checks.positiveHomogeneity.doubled, 206.4));
  assert.ok(near(checks.monotonicity.improved, 51.6));
});

test("ES spectral weight integrates to one and loads only the tail", () => {
  const alpha = 0.95;
  assert.equal(spectralWeightES(0.5, alpha), 0);
  assert.ok(near(spectralWeightES(0.99, alpha) * (1 - alpha), 1));
});

test("invalid inputs are rejected, distributions must sum to one", () => {
  assert.throws(() => twoBondModel({ p: 0 }));
  assert.throws(() => valueAtRisk(twoBondModel().single, 1));
  assert.throws(() => normalizeDistribution([{ loss: 0, prob: 0.5 }]));
});
