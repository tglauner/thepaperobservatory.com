// Hull & White (2000), "Valuing Credit Default Swaps I: No Counterparty Default Risk".
// Deterministic CDS mathematics. No dependencies.
//
// Model (interactive labs): constant hazard rate lambda, flat continuously
// compounded risk-free rate r, constant expected recovery R, maturity T, and
// premium payments `frequency` times per year with an accrual payment if a
// default falls between payment dates. The payoff on default is (1 - R) per
// unit of notional, i.e. the paper's equation (1) with accrued interest on the
// reference obligation A(t) set to zero; the Case A reconstruction below keeps
// A(t) and follows the paper exactly. All PVs are per unit of notional unless
// a function says otherwise. Rates are decimals per year; spreads are decimals
// of notional per year (0.01 = 100 bp).

function bounded(name, value, min, max) {
  if (!Number.isFinite(value) || value < min || value > max)
    throw new Error(`${name} must be finite and between ${min} and ${max}.`);
}

function validateCds({ hazard, recovery, maturity, rate, frequency }) {
  bounded("Hazard rate", hazard, 0, 0.5);
  bounded("Recovery rate", recovery, 0, 1);
  bounded("Maturity", maturity, 0.25, 30);
  bounded("Risk-free rate", rate, -0.05, 0.2);
  if (!Number.isInteger(frequency) || frequency < 1 || frequency > 12)
    throw new Error("Payment frequency must be an integer from 1 to 12.");
  const periods = maturity * frequency;
  if (Math.abs(Math.round(periods) - periods) > 1e-9)
    throw new Error("Maturity must be a whole number of payment periods.");
}

// Two legs of a plain-vanilla CDS. `payoff` is the fraction of notional paid on
// default: (1 - R) for a vanilla CDS, 1 for a binary CDS (fixed $1 payoff).
function legs({ hazard, recovery, maturity, rate, frequency }, payoff) {
  const periods = Math.round(maturity * frequency);
  const dt = 1 / frequency;
  const k = rate + hazard;
  const survival = Math.exp(-hazard * maturity);
  if (k === 0) return { protectionLeg: 0, riskyAnnuity: maturity, survival };
  const protectionLeg = payoff * hazard * (1 - Math.exp(-k * maturity)) / k;
  let riskyAnnuity = 0;
  for (let i = 1; i <= periods; i++) riskyAnnuity += dt * Math.exp(-k * i * dt);
  // Accrual on default inside each payment period [a, b]:
  // hazard * integral_a^b (t - a) exp(-k t) dt, in closed form.
  for (let i = 0; i < periods; i++) {
    const a = i * dt, b = (i + 1) * dt;
    riskyAnnuity += hazard * (
      Math.exp(-k * a) / (k * k) - Math.exp(-k * b) / (k * k) - (b - a) * Math.exp(-k * b) / k
    );
  }
  return { protectionLeg, riskyAnnuity, survival };
}

// Paper equation (9) with A(t) = 0: the par spread that makes the two legs equal.
export function cdsValuation(parameters) {
  validateCds(parameters);
  const { protectionLeg, riskyAnnuity, survival } = legs(parameters, 1 - parameters.recovery);
  return {
    protectionLeg,
    riskyAnnuity,
    premiumLegAtPar: protectionLeg,
    spread: riskyAnnuity === 0 ? 0 : protectionLeg / riskyAnnuity,
    survival,
    defaultProbability: 1 - survival,
  };
}

// Binary CDS: a fixed $1 payoff on default. Same denominator as the vanilla
// spread, so it is far more sensitive to the recovery assumption (paper p. 20,
// Figure 2). A vanilla CDS with R = 0 is the same contract.
export function binaryCdsValuation(parameters) {
  validateCds(parameters);
  const { protectionLeg, riskyAnnuity, survival } = legs(parameters, 1);
  return {
    protectionLeg,
    riskyAnnuity,
    spread: riskyAnnuity === 0 ? 0 : protectionLeg / riskyAnnuity,
    survival,
  };
}

// Paper Section 1, p. 5: back a constant hazard rate out of the price gap
// between a zero-coupon Treasury bond and a similar corporate bond.
// Treasury and corporate yields are continuously compounded. The claim on
// default is the bond's face value (a zero-coupon bond has no accrued
// interest), so with recovery R the loss given default is (1 - R) * face and
// the risk-neutral default probability over the bond's life is
// p = (G - B) / ((1 - R) * face * v(T)), hazard = -ln(1 - p) / T.
// A zero or negative price gap means no credit spread and a zero hazard.
export function bondImpliedHazard({ treasuryYield, corporateYield, maturity, recovery, face = 100 }) {
  bounded("Treasury yield", treasuryYield, -0.05, 0.5);
  bounded("Corporate yield", corporateYield, -0.05, 1);
  bounded("Maturity", maturity, 0.01, 30);
  bounded("Recovery rate", recovery, 0, 0.95);
  bounded("Face value", face, 1e-8, 1e9);
  const discount = Math.exp(-treasuryYield * maturity);
  const treasuryPrice = face * discount;
  const corporatePrice = face * Math.exp(-corporateYield * maturity);
  const priceGap = treasuryPrice - corporatePrice;
  if (priceGap <= 0) {
    return { treasuryPrice, corporatePrice, priceGap, defaultProbability: 0, hazard: 0 };
  }
  const defaultProbability = priceGap / ((1 - recovery) * treasuryPrice);
  if (defaultProbability >= 1)
    throw new Error("Recovery rate is too high for the observed bond price gap: implied default probability reaches 1.");
  return { treasuryPrice, corporatePrice, priceGap, defaultProbability, hazard: -Math.log(1 - defaultProbability) / maturity };
}

// Paper pp. 3-4 worked example, generalized: a CDS with annual premium
// payments, a default `defaultTime` years into the swap, and cash settlement at
// a post-default bond price quoted per $100 of par. Premiums are paid once a
// year on each anniversary before the default; the accrual covers the part of
// the year elapsed since the last payment.
export function workedExample({ notional, spread, defaultTime, postDefaultPrice }) {
  bounded("Notional", notional, 1, 1e12);
  bounded("Annual spread", spread, 0, 1);
  bounded("Default time", defaultTime, 0, 5);
  bounded("Post-default bond price", postDefaultPrice, 0, 100);
  const annualPremium = spread * notional;
  const fullPayments = Math.floor(defaultTime + 1e-9);
  const premiumsPaid = annualPremium * fullPayments;
  const accrual = annualPremium * (defaultTime - fullPayments);
  const payoff = (1 - postDefaultPrice / 100) * notional;
  return { annualPremium, fullPayments, premiumsPaid, accrual, payoff, totalPaidByBuyer: premiumsPaid + accrual };
}

// Paper equation (12): the no-arbitrage shortcut for the vanilla spread.
// s* is the par-yield spread (corporate minus Treasury), a* the average accrued
// interest on the par-yield corporate bond, a the average accrued interest on
// the reference obligation, R the expected recovery rate.
export function equation12Estimate({ parYieldSpread, recovery, avgAccrualReference, avgAccrualPar }) {
  bounded("Par-yield spread", parYieldSpread, -1, 2);
  bounded("Recovery rate", recovery, 0, 1);
  bounded("Average accrued interest (reference)", avgAccrualReference, 0, 1);
  bounded("Average accrued interest (par bond)", avgAccrualPar, 0, 1);
  return parYieldSpread * (1 - recovery - avgAccrualReference * recovery) /
    ((1 - recovery) * (1 + avgAccrualPar));
}

// ---------------------------------------------------------------------------
// Reconstructions of the paper's own numbers (Section 1, Tables 2-3; Section 2,
// Case A). These re-derive the paper's tables from its stated inputs; they are
// not market data and are labelled as reconstructions wherever displayed.
// ---------------------------------------------------------------------------

// Table 2 inputs: six bonds, 7% coupon paid semiannually, Treasury curve flat
// at 5% with semiannual compounding, expected recovery 30%.
const TABLE2 = Object.freeze([
  { maturity: 1, spreadBps: 160 }, { maturity: 2, spreadBps: 170 },
  { maturity: 3, spreadBps: 180 }, { maturity: 4, spreadBps: 190 },
  { maturity: 5, spreadBps: 200 }, { maturity: 10, spreadBps: 220 },
]);
const TABLE2_TREASURY = 0.05;
const TABLE2_COUPON = 0.07;
const TABLE2_RECOVERY = 0.30;
const discountSemiannual = t => Math.pow(1 + TABLE2_TREASURY / 2, -2 * t);

function table2Cashflows(maturity) {
  const flows = [];
  for (let k = 1; k <= 2 * maturity; k++)
    flows.push({ t: k / 2, amount: k === 2 * maturity ? 100 + 100 * TABLE2_COUPON / 2 : 100 * TABLE2_COUPON / 2 });
  return flows;
}
function table2NoDefaultPrice(bond) {
  return table2Cashflows(bond.maturity).reduce((sum, flow) => sum + flow.amount * discountSemiannual(flow.t), 0);
}
function table2MarketPrice(bond) {
  const yieldRate = TABLE2_TREASURY + bond.spreadBps / 10000;
  return table2Cashflows(bond.maturity).reduce(
    (sum, flow) => sum + flow.amount * Math.pow(1 + yieldRate / 2, -2 * flow.t), 0);
}

// beta_ij, equation (5): integral over [a, b] of v(t) [F_j(t) - R C_j(t)] dt.
// Claim = no-default value: C_j(t) = F_j(t), so the integrand is
// (1 - R) v(t) F_j(t); v(t) F_j(t) is the sum of discounted cash flows after t,
// which integrates in closed form over each interval.
function betaNoDefaultValue(a, b, bond) {
  let sum = 0;
  for (const flow of table2Cashflows(bond.maturity))
    if (flow.t > a) sum += flow.amount * discountSemiannual(flow.t) * (Math.min(b, flow.t) - a);
  return (1 - TABLE2_RECOVERY) * sum;
}

// Claim = face value plus accrued interest: C_j(t) = 100 (1 + 0.07 (t - t*))
// with t* the preceding semiannual payment date. No closed form, so Simpson's
// rule (the paper, p. 9, suggests Simpson's rule for these integrals).
function betaFacePlusAccrued(a, b, bond, intervals = 2000) {
  const forwardPrice = t => table2Cashflows(bond.maturity)
    .filter(flow => flow.t > t)
    .reduce((sum, flow) => sum + flow.amount * discountSemiannual(flow.t) / discountSemiannual(t), 0);
  const claim = t => 100 * (1 + TABLE2_COUPON * (t - Math.floor(t * 2) / 2));
  const integrand = t => discountSemiannual(t) * (forwardPrice(t) - TABLE2_RECOVERY * claim(t));
  const h = (b - a) / intervals;
  let sum = integrand(a) + integrand(b);
  for (let i = 1; i < intervals; i++) sum += (i % 2 === 0 ? 2 : 4) * integrand(a + i * h);
  return sum * h / 3;
}

const EDGES = [0, 1, 2, 3, 4, 5, 10];

// Table 3: implied default probability densities, by the inductive
// equation (6), for either claim assumption.
export function paperTable3Densities(claim = "face-plus-accrued") {
  const beta = claim === "no-default-value" ? betaNoDefaultValue
    : claim === "face-plus-accrued" ? betaFacePlusAccrued
    : (() => { throw new Error('Claim must be "face-plus-accrued" or "no-default-value".'); })();
  const densities = [];
  for (let j = 0; j < TABLE2.length; j++) {
    let numerator = table2NoDefaultPrice(TABLE2[j]) - table2MarketPrice(TABLE2[j]);
    for (let i = 0; i < j; i++) numerator -= densities[i] * beta(EDGES[i], EDGES[i + 1], TABLE2[j]);
    densities.push(numerator / beta(EDGES[j], EDGES[j + 1], TABLE2[j]));
  }
  return densities;
}

// Paper p. 5 zero-coupon example: 5-year Treasury zero yields 5%, corporate
// zero yields 5.5%, both continuously compounded, no recovery.
export function paperZeroCouponExample() {
  const treasuryPrice = 100 * Math.exp(-0.05 * 5);
  const corporatePrice = 100 * Math.exp(-0.055 * 5);
  const priceGap = treasuryPrice - corporatePrice;
  return {
    treasuryPrice, corporatePrice, priceGap,
    defaultProbability: priceGap / (100 * Math.exp(-0.05 * 5)),
  };
}

// Case A (paper pp. 14, 17): five-year CDS, semiannual premium payments, the
// reference obligation a five-year bond paying a 10% semiannual coupon,
// recovery 30%, default densities from Table 3 (claim = face value plus
// accrued interest). Equation (9) evaluated by Simpson's rule; equation (12)
// evaluated from the paper's stated averages (s* = 2%, a* = 1.75%, a = 2.5%).
export function paperCaseA() {
  const densities = paperTable3Densities("face-plus-accrued").slice(0, 5);
  const recovery = TABLE2_RECOVERY;
  const densityAt = t => densities[Math.min(4, Math.floor(t))];
  const u = t => {
    let sum = 0;
    for (let k = 1; k <= 10; k++) if (k / 2 <= t + 1e-12) sum += 0.5 * discountSemiannual(k / 2);
    return sum;
  };
  const accrualAt = t => (t - Math.floor(t * 2) / 2) * discountSemiannual(t);
  const accruedInterest = t => 0.10 * (t - Math.floor(t * 2) / 2);
  const simpson = (f, a, b, n) => {
    const h = (b - a) / n;
    let sum = f(a) + f(b);
    for (let i = 1; i < n; i++) sum += (i % 2 === 0 ? 2 : 4) * f(a + i * h);
    return sum * h / 3;
  };
  const survival = 1 - densities.reduce((sum, q) => sum + q, 0);
  const numerator = simpson(
    t => (1 - recovery - accruedInterest(t) * recovery) * densityAt(t) * discountSemiannual(t), 0, 5, 20000);
  const denominator = simpson(
    t => densityAt(t) * (u(t) + accrualAt(t)), 0, 5, 20000) + survival * u(5);
  return {
    spread: numerator / denominator,
    equation12: equation12Estimate({
      parYieldSpread: 0.02, recovery, avgAccrualReference: 0.025, avgAccrualPar: 0.0175,
    }),
    survival,
    densities,
  };
}
