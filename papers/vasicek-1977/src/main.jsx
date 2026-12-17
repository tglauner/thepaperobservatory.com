import React, { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { ObservatoryNav, PaperContinuation } from "../../../shared/ObservatoryShell.jsx";
import {
  aCoefficient, bCoefficient, bondPrice, classifyCurve, halfLife, longYield,
  negativeRateProbability, ouMean, riskNeutralTheta, simulatePaths,
  stationarySd, yieldRate,
} from "./lib/vasicek.js";
import "./styles.css";

const storageKey = "vasicek-1977-observatory:depth";
function readDepth() { try { return localStorage.getItem(storageKey) === "advanced"; } catch { return false; } }
const pct = (x, digits = 2) => `${(x * 100).toFixed(digits)}%`;
const num = (x, digits = 3) => x.toFixed(digits);

function Slider({ id, label, value, min, max, step, display, onChange }) {
  return <div className="control"><label htmlFor={id}>{label}<output htmlFor={id}>{display(value)}</output></label>
    <input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={display(value)}
      onChange={e => onChange(Number(e.target.value))} /></div>;
}
function Stat({ label, children }) { return <div className="stat"><span>{label}</span><strong>{children}</strong></div>; }
function Heading({ number, title, children }) {
  return <div className="section-heading"><div><p className="eyebrow">EXPERIMENT {number}</p><h2>{title}</h2></div><p>{children}</p></div>;
}

// Generic multi-series line chart. series: [{points:[[x,y],...], className, width}]
function LineChart({ title, desc, series, xTicks, yTicks, xLabel, yFormat, hLines = [], caption }) {
  const box = { l: 62, r: 692, t: 24, b: 262 };
  const xs = series.flatMap(s => s.points.map(p => p[0]));
  const ys = [...series.flatMap(s => s.points.map(p => p[1])), ...hLines.map(h => h.y)];
  let [xMin, xMax] = [Math.min(...xs), Math.max(...xs)];
  let [yMin, yMax] = [Math.min(...ys), Math.max(...ys)];
  const pad = (yMax - yMin || 0.01) * 0.12;
  yMin -= pad; yMax += pad;
  if (xMax === xMin) xMax = xMin + 1;
  const x = v => box.l + ((v - xMin) / (xMax - xMin)) * (box.r - box.l);
  const y = v => box.b - ((v - yMin) / (yMax - yMin)) * (box.b - box.t);
  const line = points => points.map((p, i) => `${i ? "L" : "M"}${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`).join(" ");
  const ticks = yTicks ?? Array.from({ length: 5 }, (_, i) => yMin + ((yMax - yMin) * i) / 4);
  return <figure className="chart"><svg viewBox="0 0 720 320" role="img" aria-label={`${title}. ${desc}`}>
    <title>{title}</title><desc>{desc}</desc>
    {ticks.map((v, i) => <g key={i}>
      <line className="grid" x1={box.l} x2={box.r} y1={y(v)} y2={y(v)} />
      <text x={box.l - 9} y={y(v) + 4} textAnchor="end">{yFormat(v)}</text>
    </g>)}
    {xTicks.map(v => <g key={v}>
      <line className="grid" x1={x(v)} x2={x(v)} y1={box.t} y2={box.b} />
      <text x={x(v)} y={box.b + 20} textAnchor="middle">{v}</text>
    </g>)}
    {hLines.map(h => <g key={h.label}>
      <line className={h.className} x1={box.l} x2={box.r} y1={y(h.y)} y2={y(h.y)} />
      <text x={box.r - 4} y={y(h.y) - 6} textAnchor="end">{h.label}</text>
    </g>)}
    {series.map((s, i) => <path key={i} className={`plot ${s.className ?? ""}`} strokeWidth={s.width ?? 2.5} d={line(s.points)} />)}
    <text x={(box.l + box.r) / 2} y="310" textAnchor="middle">{xLabel}</text>
  </svg>{caption && <figcaption>{caption}</figcaption>}</figure>;
}

const PRESETS = {
  upward: { label: "Upward", r0: 0.012, kappa: 0.3, theta: 0.04, sigma: 0.02, lambda: 0.1 },
  humped: { label: "Humped", r0: 0.045, kappa: 0.3, theta: 0.04, sigma: 0.02, lambda: 0.1 },
  inverted: { label: "Inverted", r0: 0.09, kappa: 0.3, theta: 0.04, sigma: 0.02, lambda: 0.1 },
};

function App() {
  const [advanced, setAdvanced] = useState(readDepth);
  const [kappa, setKappa] = useState(0.3);
  const [theta, setTheta] = useState(0.04);
  const [sigma, setSigma] = useState(0.02);
  const [lambda, setLambda] = useState(0.1);
  const [r0, setR0] = useState(0.025);
  const [seed, setSeed] = useState(1977);
  const [answer, setAnswer] = useState(null);

  const params = { kappa, theta, sigma, lambda };
  const paths = useMemo(
    () => simulatePaths({ seed, paths: 24, years: 10, stepsPerYear: 12, r0, kappa, theta, sigma }),
    [seed, r0, kappa, theta, sigma],
  );
  const meanPath = Array.from({ length: 121 }, (_, i) => [i / 12, ouMean(i / 12, r0, params)]);
  const shape = classifyCurve(r0, params);
  const rInf = longYield(params);
  const maturities = Array.from({ length: 121 }, (_, i) => i * 0.25);
  const yieldCurve = maturities.map(tau => [tau, yieldRate(tau, r0, params)]);
  const priceCurve = maturities.map(tau => [tau, bondPrice(tau, r0, params)]);
  const bCurve = maturities.map(tau => [tau, bCoefficient(tau, kappa)]);
  const pNegStationary = negativeRateProbability(Infinity, r0, params);
  const pNeg5y = negativeRateProbability(5, r0, params);

  const setDepth = next => { setAdvanced(next); try { localStorage.setItem(storageKey, next ? "advanced" : "foundation"); } catch { /* private mode */ } };
  const applyPreset = preset => {
    setR0(preset.r0); setKappa(preset.kappa); setTheta(preset.theta);
    setSigma(preset.sigma); setLambda(preset.lambda);
  };

  return <>
    <a className="skip-link" href="#paths">Skip to the experiments</a>
    <ObservatoryNav slug="vasicek-1977" />
    <main className="hw-main">
      <header className="hero">
        <p className="eyebrow">THE VASICEK OBSERVATORY · 1977</p>
        <div className="hero-top"><span>OLDRICH VASICEK</span></div>
        <h1>One rate.<br /><em>The whole curve.</em></h1>
        <div className="hero-bottom">
          <div>
            <p className="lede">Let the instantaneous short rate wander, but pull it back toward a long-run mean. Vasicek showed that this one state variable — plus one number for the price of risk — prices every default-free bond in closed form, and that the yield curve can only rise, hump, or fall.</p>
            <p className="source-line">Oldrich Vasicek, “An equilibrium characterization of the term structure”, <em>Journal of Financial Economics</em> 5(2), 1977, pp. 177–188.<br />
              <a href="https://doi.org/10.1016/0304-405X(77)90016-2">Original source (DOI) ↗</a> · <a href="/">Return to the paper library</a></p>
          </div>
          <div className="hero-seal" aria-hidden="true"><span>SHORT RATE</span><b>OU</b><span>MEAN REVERSION</span></div>
        </div>
        <div className="chapter-row">
          <nav aria-label="Experiments">
            <a href="#paths">01 · The wandering rate</a>
            <a href="#curve">02 · Three curve shapes</a>
            <a href="#affine">03 · Affine prices</a>
          </nav>
          <div className="depth" role="group" aria-label="Reading depth">
            <button type="button" aria-pressed={!advanced} onClick={() => setDepth(false)}>Foundation</button>
            <button type="button" aria-pressed={advanced} onClick={() => setDepth(true)}>Advanced</button>
          </div>
        </div>
        <div className="assumptions"><b>Educational reconstruction.</b><span>Parameters are illustrative, not calibrated to any market. Vasicek writes the Ornstein–Uhlenbeck process as dr = α(γ − r)dt + ρdz with market price of risk q; here α, γ, ρ, q are κ, θ, σ, λ. Paths are seeded simulations using the exact Gaussian transition law.</span></div>
      </header>

      <section id="paths" className="lab">
        <Heading number="01" title="A rate on an elastic band.">The short rate is pulled toward θ with strength κ and shaken by volatility σ. Stronger pull, tighter band; more shaking, wider excursions — including, sometimes, below zero.</Heading>
        <div className="experiment">
          <aside className="controls">
            <p className="eyebrow">ORNSTEIN–UHLENBECK</p>
            <Slider id="kappa" label="Mean reversion κ" value={kappa} min={0.03} max={1.5} step={0.01} display={v => num(v, 2)} onChange={setKappa} />
            <Slider id="theta" label="Long-run mean θ" value={theta} min={0} max={0.1} step={0.0025} display={v => pct(v)} onChange={setTheta} />
            <Slider id="sigma" label="Volatility σ" value={sigma} min={0.002} max={0.05} step={0.001} display={v => pct(v)} onChange={setSigma} />
            <Slider id="r0" label="Today's short rate r₀" value={r0} min={-0.01} max={0.12} step={0.0025} display={v => pct(v)} onChange={setR0} />
            <div className="button-stack">
              <button type="button" onClick={() => setSeed(s => s + 1)}>New seeded paths (seed {seed + 1})</button>
            </div>
            <p className="small">24 paths over 10 years, monthly steps, seed {seed}. Same seed and parameters always redraw the same paths.</p>
          </aside>
          <div className="panel">
            <div className="stats">
              <Stat label="HALF-LIFE OF A SHOCK">{num(halfLife(kappa), 1)} yrs</Stat>
              <Stat label="STATIONARY SD σ/√(2κ)">{pct(stationarySd(params))}</Stat>
              <Stat label="P(r < 0) IN STATIONARITY">{pct(pNegStationary, 1)}</Stat>
            </div>
            <LineChart title="Simulated Ornstein-Uhlenbeck short-rate paths"
              desc={`24 seeded paths starting at ${pct(r0)}, mean-reverting to ${pct(theta)}. The stationary probability of a negative rate is ${pct(pNegStationary, 1)}.`}
              series={[
                ...paths.map(path => ({ points: path.map((r, i) => [i / 12, r]), className: "path-line", width: 1 })),
                { points: meanPath, className: "rust", width: 2.5 },
              ]}
              xTicks={[0, 2, 4, 6, 8, 10]} xLabel="Years from today" yFormat={v => pct(v, 0)}
              hLines={[
                { y: theta, label: `θ = ${pct(theta)}`, className: "marker" },
                { y: 0, label: "0%", className: "zero-line" },
              ]}
              caption={<p>Thin lines: seeded paths. Rust line: the conditional mean θ + (r₀ − θ)e<sup>−κt</sup>. The Gaussian law is the model's bargain — everything is closed-form, but no value of σ &gt; 0 ever rules out negative rates: in stationarity r ~ N(θ, σ²/2κ), so P(r &lt; 0) = {pct(pNegStationary, 1)} here, and P(r<sub>5y</sub> &lt; 0) = {pct(pNeg5y, 1)}.</p>} />
            <p className="interpretation">κ sets the clock: a deviation from θ halves every {num(halfLife(kappa), 1)} years. σ and κ together set the width of the band the rate lives in — raise σ or weaken κ and the paths spill below zero more often. That spill is not a simulation error; it is built into the normal distribution Vasicek chose for tractability.</p>
          </div>
        </div>
        {advanced && <div className="advanced"><h3>The process, exactly</h3>
          <div className="equations">
            <p>dr<sub>t</sub> = κ(θ − r<sub>t</sub>)dt + σ dW<sub>t</sub><sup>P</sup></p>
            <p>r<sub>t+h</sub> | r<sub>t</sub> ~ N( θ + (r<sub>t</sub> − θ)e<sup>−κh</sup>, (σ²/2κ)(1 − e<sup>−2κh</sup>) )</p>
          </div>
          <p>The simulation steps with this exact transition density, not an Euler approximation, so the paths are exact at the monthly grid for any κ. As h → ∞ the law tends to the stationary N(θ, σ²/2κ) (paper eqs. 25–26). Vasicek is explicit that the OU choice is an illustration, “not claimed to represent the best description of the spot rate behavior” (p. 185) — the paper's general result covers any one-factor diffusion dr = f(r,t)dt + ρ(r,t)dz.</p></div>}
      </section>

      <section id="curve" className="lab">
        <Heading number="02" title="Rise, hump, or fall — nothing else.">One state variable means one family of curves. Where today's short rate sits relative to the long-run yield decides the shape; every curve ends at the same asymptote R(∞).</Heading>
        <div className="experiment">
          <aside className="controls">
            <p className="eyebrow">CURVE SHAPE PRESETS</p>
            <div className="button-stack">
              {Object.entries(PRESETS).map(([key, preset]) =>
                <button key={key} type="button" aria-pressed={shape === key && r0 === preset.r0}
                  onClick={() => applyPreset(preset)}>{preset.label} (r₀ = {pct(preset.r0, 1)})</button>)}
            </div>
            <Slider id="r0-curve" label="Today's short rate r₀" value={r0} min={-0.01} max={0.12} step={0.0025} display={v => pct(v)} onChange={setR0} />
            <Slider id="lambda" label="Market price of risk λ" value={lambda} min={-0.6} max={0.6} step={0.05} display={v => num(v, 2)} onChange={setLambda} />
            <p className="small">λ is Vasicek's q: the expected excess return on a bond per unit of its volatility. κ, θ, σ follow Experiment 01.</p>
          </aside>
          <div className="panel">
            <div className="stats">
              <Stat label="SHAPE">{shape[0].toUpperCase() + shape.slice(1)}</Stat>
              <Stat label="LONG YIELD R(∞)">{pct(rInf)}</Stat>
              <Stat label="10-YEAR YIELD / PRICE">{pct(yieldRate(10, r0, params))} · {num(bondPrice(10, r0, params))}</Stat>
            </div>
            <LineChart title="Vasicek yield curve"
              desc={`A ${shape} yield curve from ${pct(r0)} at zero maturity toward the long yield ${pct(rInf)}.`}
              series={[{ points: yieldCurve, className: "teal" }]}
              xTicks={[0, 5, 10, 15, 20, 25, 30]} xLabel="Maturity T − t (years)" yFormat={v => pct(v, 1)}
              hLines={[{ y: rInf, label: `R(∞) = ${pct(rInf)}`, className: "marker" }]}
              caption={<p>Yield R(t,T) for a zero-coupon bond (paper eq. 29). It starts at r₀ and approaches R(∞) = θ + λσ/κ − σ²/(2κ²). The last term is convexity: volatility alone drags the long yield below the risk-adjusted mean.</p>} />
            <p className="interpretation">{shape === "upward"
              ? "r₀ sits well below R(∞): yields climb toward the asymptote as maturity lengthens. This is the normal curve — the market expects the short rate to be pulled up toward θ, and λ adds a term premium on top."
              : shape === "humped"
                ? "r₀ sits in the narrow window where the curve first rises — the pull toward θ and the term premium dominate — then bends down to R(∞) as convexity and mean reversion take over. Vasicek's three shapes are exhaustive: no curve in this model turns twice."
                : "r₀ sits above the long yield: the elastic band pulls expected future short rates down, so longer bonds yield less. An inverted curve here is not a forecast of cuts; it is mean reversion arithmetic."}</p>
          </div>
        </div>
        {advanced && <div className="advanced"><h3>Where λ comes from — equilibrium vs no-arbitrage</h3>
          <div className="equations">
            <p>(μ(t,T) − r) / σ<sub>P</sub>(t,T) = λ for every maturity T &nbsp;(paper eq. 14)</p>
            <p>R(∞) = θ + λσ/κ − σ²/(2κ²) &nbsp;(paper eq. 28)</p>
          </div>
          <p>Vasicek's arbitrage argument — hedge two bonds against each other until the portfolio is instantaneously riskless — forces the ratio of excess return to volatility to be the same λ for all maturities. But no-arbitrage does not determine λ itself: it is an equilibrium object, set by investors' preferences and endowments, which is why the paper is titled an <em>equilibrium</em> characterization. In modern language λ shifts the pricing-measure mean to θ<sup>Q</sup> = θ + λσ/κ = {pct(riskNeutralTheta(params))} here (sign convention: λ is Vasicek's q, so positive λ raises yields; many textbooks define λ with the opposite sign). Contrast a no-arbitrage model such as Hull–White or HJM, which takes today's curve as given and backs out a time-dependent drift to fit it exactly. Vasicek's curve is an output, not an input — it generally will not match the traded curve, and that misfit is the price of the equilibrium story.</p></div>}
      </section>

      <section id="affine" className="lab">
        <Heading number="03" title="Affine: price = A · exp(−B·r).">Every bond price is an exponential of a linear function of the short rate. B(τ) is the bond's rate sensitivity — it grows with maturity, then saturates at 1/κ, because distant cash flows are discounted at rates that have forgotten today.</Heading>
        <div className="experiment">
          <aside className="controls">
            <p className="eyebrow">BOND PRICES TODAY</p>
            <div className="fixed-inputs">
              <div><dt>r₀</dt><dd>{pct(r0)}</dd></div>
              <div><dt>κ · θ · σ</dt><dd>{num(kappa, 2)} · {pct(theta, 1)} · {pct(sigma, 1)}</dd></div>
              <div><dt>λ · θ<sup>Q</sup></dt><dd>{num(lambda, 2)} · {pct(riskNeutralTheta(params))}</dd></div>
              <div><dt>1/κ (B ceiling)</dt><dd>{num(1 / kappa, 2)}</dd></div>
            </div>
            <p className="small">Parameters follow Experiments 01–02. A(τ) collects everything that does not depend on today's rate; B(τ) multiplies r₀.</p>
          </aside>
          <div className="panel">
            <LineChart title="Bond price and B coefficient by maturity"
              desc={`Zero-coupon price falls from 1 at maturity zero to ${num(bondPrice(30, r0, params))} at 30 years, while B rises toward ${num(1 / kappa, 2)}.`}
              series={[
                { points: priceCurve, className: "teal" },
                { points: bCurve.map(([tau, b]) => [tau, b / (1 / kappa)]), className: "rust" },
              ]}
              xTicks={[0, 5, 10, 15, 20, 25, 30]} xLabel="Maturity T − t (years)" yFormat={v => num(v, 1)}
              caption={<div className="legend"><span><i className="teal" />Price P(t,T), per 1 paid at T</span>
                <span><i className="rust" />B(τ) scaled by its ceiling 1/κ</span></div>} />
            <div className="ensemble">
              <div><p className="eyebrow">THE AFFINE SPLIT</p><h3>One formula, every maturity</h3>
                <p>P(t,T) = A(τ)e<sup>−B(τ)r</sup> with τ = T − t. At τ = 0, A = 1 and B = 0, so P = 1 exactly — a maturing bond is worth its face value whatever r does.</p></div>
              <table><thead><tr><th>τ</th><th>B(τ)</th><th>A(τ)</th><th>P</th><th>Yield</th></tr></thead>
                <tbody>{[1, 5, 10, 30].map(tau => <tr key={tau}><th>{tau}y</th>
                  <td>{num(bCoefficient(tau, kappa))}</td><td>{num(aCoefficient(tau, params))}</td>
                  <td>{num(bondPrice(tau, r0, params))}</td><td>{pct(yieldRate(tau, r0, params))}</td></tr>)}</tbody></table>
            </div>
          </div>
        </div>
        {advanced && <div className="advanced"><h3>The Riccati equation that collapses</h3>
          <div className="equations">
            <p>P(t,T) = A(t,T) e<sup>−B(t,T) r<sub>t</sub></sup>, &nbsp; B(τ) = (1 − e<sup>−κτ</sup>)/κ</p>
            <p>B′(τ) = 1 − κB(τ) − ½βB(τ)², &nbsp; β = 0 here; &nbsp; A′/A = −κθ<sup>Q</sup>B + ½σ²B²</p>
            <p>log A(τ) = R(∞)(B(τ) − τ) − σ²B(τ)²/(4κ)</p>
          </div>
          <p>Substituting the affine guess into Vasicek's term-structure PDE (paper eq. 15) gives ODEs for A and B. In a general affine model B obeys a Riccati equation with a quadratic term from state-dependent volatility; Vasicek's constant σ makes β = 0, so the Riccati equation degenerates to the linear B′ = 1 − κB, solvable by inspection. CIR (1985) restores the quadratic term with σ√r diffusion — and with it, non-negative rates, at the cost of the Gaussian simplicity above. B(τ) is also the bond's duration-like sensitivity: ∂log P/∂r = −B(τ), capped at 1/κ no matter how long the bond.</p></div>}
      </section>

      <section className="knowledge">
        <div><p className="eyebrow">CHECK YOURSELF</p><h2>What pins down λ?</h2>
          <p className="small">No-arbitrage forces every bond to earn the same excess return per unit of volatility. What determines the level of that common λ?</p></div>
        <div>
          <div className="answers">
            {["No-arbitrage alone", "Equilibrium: preferences and endowments", "Today's yield curve, fitted exactly"].map((text, i) =>
              <button key={text} type="button" aria-pressed={answer === i} onClick={() => setAnswer(i)}>{text}</button>)}
          </div>
          {answer !== null && <p className="answer-feedback">{answer === 1
            ? "Right. Arbitrage makes λ common across maturities; its level is an equilibrium quantity. Fitting today's curve exactly is the later no-arbitrage (Hull–White / HJM) programme, not Vasicek's."
            : "Not quite. Arbitrage only forces λ to be the same for every maturity. Its level comes from equilibrium — preferences and endowments — which is the point of the paper's title."}</p>}
        </div>
      </section>

      <section className="glossary"><dl>
        <div><dt>Short rate r</dt><dd>The instantaneous borrowing/lending rate; the single state variable for the whole curve.</dd></div>
        <div><dt>Mean reversion κ</dt><dd>Speed of the pull toward θ. Half-life of a shock is ln 2 / κ.</dd></div>
        <div><dt>Market price of risk λ</dt><dd>Excess return per unit of bond volatility, common to all maturities (Vasicek's q).</dd></div>
        <div><dt>Affine price</dt><dd>P = A(τ)e<sup>−B(τ)r</sup>: log price linear in the state variable, hence closed-form yields.</dd></div>
      </dl></section>
    </main>
    <PaperContinuation slug="vasicek-1977" />
  </>;
}

createRoot(document.getElementById("root")).render(<App />);
