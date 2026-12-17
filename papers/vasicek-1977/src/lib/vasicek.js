// Vasicek (1977) one-factor equilibrium term-structure model.
//
// Physical dynamics:        dr = kappa (theta - r) dt + sigma dW^P
// Market price of risk:     lambda is Vasicek's q (paper eq. 14), signed so a
//                           bond's expected excess return is lambda * sigma * B(tau)
//                           and the risk-neutral long-run mean is
//                           thetaQ = theta + lambda * sigma / kappa.
//                           (Many textbooks define lambda with the opposite sign.)
// Zero-coupon bond:         P(t,T) = A(tau) exp(-B(tau) r),  tau = T - t
//                           B(tau) = (1 - exp(-kappa tau)) / kappa
//                           log A(tau) = Rinf (B(tau) - tau) - sigma^2 B(tau)^2 / (4 kappa)
//                           Rinf = theta + lambda sigma/kappa - sigma^2/(2 kappa^2)
//                           (paper eqs. 27-29, with alpha=kappa, gamma=theta, rho=sigma)

function checkParams({ kappa, theta, sigma, lambda = 0 }) {
  for (const [name, value] of Object.entries({ kappa, theta, sigma, lambda })) {
    if (!Number.isFinite(value)) throw new TypeError(`${name} must be finite`);
  }
  if (kappa <= 0) throw new RangeError("kappa must be positive");
  if (sigma < 0) throw new RangeError("sigma must be non-negative");
}
function checkTau(tau) {
  if (!Number.isFinite(tau) || tau < 0) throw new RangeError("tau must be a non-negative number of years");
}

export function bCoefficient(tau, kappa) {
  checkTau(tau);
  if (!(kappa > 0)) throw new RangeError("kappa must be positive");
  if (tau === 0) return 0;
  // -expm1 keeps accuracy for small kappa*tau, where B(tau) ~ tau.
  return -Math.expm1(-kappa * tau) / kappa;
}

export function riskNeutralTheta({ kappa, theta, sigma, lambda = 0 }) {
  checkParams({ kappa, theta, sigma, lambda });
  return theta + (lambda * sigma) / kappa;
}

export function longYield(params) {
  const { kappa, sigma } = params;
  checkParams(params);
  return riskNeutralTheta(params) - sigma ** 2 / (2 * kappa ** 2);
}

export function logA(tau, params) {
  checkTau(tau);
  checkParams(params);
  const B = bCoefficient(tau, params.kappa);
  return longYield(params) * (B - tau) - (params.sigma ** 2 * B ** 2) / (4 * params.kappa);
}

export function aCoefficient(tau, params) {
  return Math.exp(logA(tau, params));
}

export function bondPrice(tau, r, params) {
  checkTau(tau);
  if (!Number.isFinite(r)) throw new TypeError("r must be finite");
  if (tau === 0) return 1;
  return Math.exp(logA(tau, params) - bCoefficient(tau, params.kappa) * r);
}

// Continuously compounded yield R(t,T) of paper eq. (29); R(t,0) = r.
export function yieldRate(tau, r, params) {
  checkTau(tau);
  if (tau === 0) return r;
  const B = bCoefficient(tau, params.kappa);
  const Rinf = longYield(params);
  return Rinf + ((r - Rinf) * B) / tau + (params.sigma ** 2 * B ** 2) / (4 * params.kappa * tau);
}

export function forwardRate(tau, r, params) {
  checkTau(tau);
  checkParams(params);
  const { kappa, sigma } = params;
  const Rinf = longYield(params);
  const decay = Math.exp(-kappa * tau);
  return Rinf + (r - Rinf) * decay + (sigma ** 2 * decay * (1 - decay)) / (2 * kappa ** 2);
}

// Shape of the yield curve (paper, pp. 186-187): monotonically increasing for
// r <= Rinf - sigma^2/(4 kappa^2), humped between that and
// Rinf + sigma^2/(2 kappa^2) = theta + lambda sigma/kappa, and monotonically
// decreasing above the second threshold.
export function classifyCurve(r, params) {
  checkParams(params);
  const { kappa, sigma } = params;
  const Rinf = longYield(params);
  const upTo = Rinf - sigma ** 2 / (4 * kappa ** 2);
  const downFrom = Rinf + sigma ** 2 / (2 * kappa ** 2);
  if (r <= upTo) return "upward";
  if (r >= downFrom) return "inverted";
  return "humped";
}

export function ouMean(horizon, r0, { kappa, theta }) {
  checkTau(horizon);
  return theta + (r0 - theta) * Math.exp(-kappa * horizon);
}

export function ouVariance(horizon, { kappa, sigma }) {
  checkTau(horizon);
  return (sigma ** 2 / (2 * kappa)) * -Math.expm1(-2 * kappa * horizon);
}

export function stationarySd({ kappa, sigma }) {
  if (!(kappa > 0)) throw new RangeError("kappa must be positive");
  return sigma / Math.sqrt(2 * kappa);
}

export function halfLife(kappa) {
  if (!(kappa > 0)) throw new RangeError("kappa must be positive");
  return Math.LN2 / kappa;
}

// Abramowitz & Stegun 7.1.26 erf approximation (|error| <= 1.5e-7).
function erf(x) {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-ax * ax);
  return sign * y;
}

export function normalCdf(x) {
  return 0.5 * (1 + erf(x / Math.SQRT2));
}

// P(r_horizon < 0). Horizon = Infinity gives the stationary probability.
// The Gaussian OU law always puts some mass below zero when sigma > 0.
export function negativeRateProbability(horizon, r0, params) {
  checkParams(params);
  if (horizon === Infinity) {
    const sd = stationarySd(params);
    return sd === 0 ? (params.theta < 0 ? 1 : 0) : normalCdf(-params.theta / sd);
  }
  checkTau(horizon);
  const sd = Math.sqrt(ouVariance(horizon, params));
  const mean = ouMean(horizon, r0, params);
  if (sd === 0) return mean < 0 ? 1 : 0;
  return normalCdf(-mean / sd);
}

// Deterministic PRNG (mulberry32) so the exhibit's paths are reproducible.
export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Exact OU transitions (not Euler): r' is Gaussian with the analytic
// conditional mean and variance, so paths are exact at any step size.
export function simulatePaths({ seed = 1977, paths = 24, years = 10, stepsPerYear = 12, r0, kappa, theta, sigma }) {
  checkParams({ kappa, theta, sigma });
  const steps = Math.round(years * stepsPerYear);
  const dt = years / steps;
  const decay = Math.exp(-kappa * dt);
  const stepSd = sigma * Math.sqrt(-Math.expm1(-2 * kappa * dt) / (2 * kappa));
  const random = seededRandom(seed);
  let spare = null;
  const gaussian = () => {
    if (spare !== null) { const value = spare; spare = null; return value; }
    let u = 0;
    while (u === 0) u = random();
    const radius = Math.sqrt(-2 * Math.log(u));
    const angle = 2 * Math.PI * random();
    spare = radius * Math.sin(angle);
    return radius * Math.cos(angle);
  };
  return Array.from({ length: paths }, () => {
    const path = [r0];
    for (let i = 0; i < steps; i += 1) {
      path.push(theta + (path[i] - theta) * decay + stepSd * gaussian());
    }
    return path;
  });
}
