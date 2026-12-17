import React, { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { ObservatoryNav, PaperContinuation } from "../../../shared/ObservatoryShell.jsx";
import { binomialPrice, blackScholes, buildTree, convergence } from "./lib/binomial.js";
import "./styles.css";

const storageKey = "cox-ross-rubinstein-1979-observatory:depth";
function readDepth() { try { return localStorage.getItem(storageKey) === "advanced"; } catch { return false; } }
const money = x => `$${x.toFixed(2)}`;
const num = (x, d = 4) => x.toFixed(d);

function Slider({ id, label, value, min, max, step, display, onChange }) {
  return <div className="control"><label htmlFor={id}>{label}<output htmlFor={id}>{display(value)}</output></label><input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={display(value)} onChange={e => onChange(Number(e.target.value))} /></div>;
}
function Stat({ label, children }) { return <div className="stat"><span>{label}</span><strong>{children}</strong></div>; }
function Heading({ number, title, children }) {
  return <div className="section-heading"><div><p className="eyebrow">EXPERIMENT {number}</p><h2>{title}</h2></div><p>{children}</p></div>;
}

// Recombining tree: x = step, y spread by net up moves. Node label = stock,
// sub-label = option value; rust ring = early exercise is optimal there.
function TreeChart({ tree, steps }) {
  const W = 720, H = 340, padX = 55, padY = 34;
  const x = i => padX + (steps === 0 ? 0 : i / steps) * (W - 2 * padX);
  const y = (i, j) => H / 2 - (2 * j - i) * ((H / 2 - padY) / Math.max(steps, 1));
  const edges = [], nodes = [];
  tree.levels.forEach((row, i) => row.forEach((node, j) => {
    if (i < steps) {
      edges.push(<line key={`e${i}-${j}u`} className="grid" x1={x(i)} y1={y(i, j)} x2={x(i + 1)} y2={y(i + 1, j + 1)} />);
      edges.push(<line key={`e${i}-${j}d`} className="grid" x1={x(i)} y1={y(i, j)} x2={x(i + 1)} y2={y(i + 1, j)} />);
    }
    nodes.push(<g key={`n${i}-${j}`}>
      <circle cx={x(i)} cy={y(i, j)} r={node.exercise ? 7 : 5} className={node.exercise ? "chart-dot rust-dot" : "chart-dot"} />
      <text x={x(i)} y={y(i, j) - 11} textAnchor="middle">{node.spot.toFixed(0)}</text>
      <text x={x(i)} y={y(i, j) + 20} textAnchor="middle" className="node-value">{node.value.toFixed(2)}</text>
    </g>);
  }));
  return <figure className="chart"><svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby="tree-title tree-desc">
    <title id="tree-title">Binomial stock-price tree</title>
    <desc id="tree-desc">Each node shows the stock price above and the option value below. The tree recombines: an up move then a down move lands on the same node as down then up.</desc>
    {edges}{nodes}
  </svg><figcaption><div className="legend"><span><i className="teal" />Stock price (top) · option value (bottom)</span><span><i className="rust" />Early exercise optimal</span></div>
  <p>Read left to right in time. Values are computed right to left: each node is the discounted risk-neutral average of its two children — or intrinsic value, if exercising beats waiting.</p></figcaption></figure>;
}

function ConvergenceChart({ series, bsPrice, steps }) {
  const W = 720, H = 300, box = { l: 58, r: 690, t: 24, b: 252 };
  const prices = series.map(s => s.price).concat(bsPrice);
  const lo = Math.min(...prices), hi = Math.max(...prices), pad = Math.max((hi - lo) * 0.15, 0.05);
  const x = n => box.l + (Math.log(n) / Math.log(200)) * (box.r - box.l);
  const y = v => box.b - ((v - (lo - pad)) / ((hi + pad) - (lo - pad))) * (box.b - box.t);
  const path = series.map((s, i) => `${i ? "L" : "M"}${x(s.steps).toFixed(1)},${y(s.price).toFixed(1)}`).join(" ");
  return <figure className="chart"><svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby="conv-title conv-desc">
    <title id="conv-title">Binomial price converging to Black-Scholes</title>
    <desc id="conv-desc">As the number of steps grows, the binomial price oscillates with shrinking amplitude around the Black-Scholes price.</desc>
    {[1, 2, 5, 10, 25, 50, 100, 200].map(n => <g key={n}>
      <line className="grid" x1={x(n)} x2={x(n)} y1={box.t} y2={box.b} />
      <text x={x(n)} y="272" textAnchor="middle">{n}</text></g>)}
    <line className="tangent" x1={box.l} x2={box.r} y1={y(bsPrice)} y2={y(bsPrice)} />
    <path className="plot teal" d={path} />
    <circle cx={x(Math.min(steps, 200))} cy={y(series.reduce((a, s) => Math.abs(s.steps - steps) < Math.abs(a.steps - steps) ? s : a).price)} r="6" className="chart-dot" />
    <text x={box.r} y={y(bsPrice) - 8} textAnchor="end">Black–Scholes {money(bsPrice)}</text>
    <text x="374" y="294" textAnchor="middle">steps (log scale)</text>
  </svg><figcaption><div className="legend"><span><i className="teal" />Binomial price</span><span><i className="tangent" />Black–Scholes limit</span></div>
  <p>The sawtooth is real: whether a node lands just above or below the strike alternates with step parity, so the error shrinks like 1/steps while flipping sign.</p></figcaption></figure>;
}

function App() {
  const [advanced, setAdvanced] = useState(readDepth);
  const [spot, setSpot] = useState(100);
  const [strike, setStrike] = useState(100);
  const [volatility, setVolatility] = useState(0.2);
  const [rate, setRate] = useState(0.05);
  const [time, setTime] = useState(1);
  const [steps, setSteps] = useState(10);
  const [type, setType] = useState("call");
  const [american, setAmerican] = useState(false);
  const [answer, setAnswer] = useState(null);

  const params = { spot, strike, rate, volatility, time, steps, type, american };
  const result = useMemo(() => binomialPrice(params), [spot, strike, rate, volatility, time, steps, type, american]);
  const european = useMemo(() => binomialPrice({ ...params, american: false }), [spot, strike, rate, volatility, time, steps, type]);
  const americanPrice = useMemo(() => binomialPrice({ ...params, american: true }), [spot, strike, rate, volatility, time, steps, type]);
  const bs = blackScholes(params);
  const bsPrice = type === "call" ? bs.call : bs.put;
  const treeSteps = Math.min(steps, 7);
  const tree = useMemo(() => buildTree({ ...params, steps: treeSteps }), [spot, strike, rate, volatility, time, treeSteps, type, american]);
  const series = useMemo(() => convergence({ ...params, american: false },
    Array.from({ length: 60 }, (_, i) => Math.max(1, Math.round(Math.exp(i / 59 * Math.log(200))))).filter((v, i, a) => a.indexOf(v) === i)),
    [spot, strike, rate, volatility, time, type]);

  const setDepth = next => { setAdvanced(next); try { localStorage.setItem(storageKey, next ? "advanced" : "foundation"); } catch { /* private mode */ } };
  const premium = americanPrice.price - european.price;

  return <>
    <a className="skip-link" href="#tree">Skip to the experiments</a>
    <ObservatoryNav />
    <main className="hw-main">
      <header className="hero">
        <p className="eyebrow">THE BINOMIAL OBSERVATORY · 1979</p>
        <div className="hero-top"><span>COX, ROSS &amp; RUBINSTEIN</span></div>
        <h1>Two moves.<br /><em>Every price.</em></h1>
        <div className="hero-bottom">
          <div>
            <p className="lede">Let the stock do only two things — up or down — and an option becomes arithmetic: replicate it with shares and borrowing, read off the price. Chain enough two-move worlds together and Black–Scholes falls out, plus American exercise that Black–Scholes never had.</p>
            <p className="source-line">John C. Cox, Stephen A. Ross &amp; Mark Rubinstein, “Option pricing: A simplified approach”, <em>Journal of Financial Economics</em> 7(3), 1979, pp. 229–263.<br />
            <a href="https://doi.org/10.1016/0304-405X(79)90015-1">Original source (DOI) ↗</a> · <a href="/">Return to the paper library</a></p>
          </div>
          <div className="hero-seal" aria-hidden="true"><span>BINOMIAL</span><b>u/d</b><span>p = (e<sup>rΔt</sup>−d)/(u−d)</span></div>
        </div>
        <div className="chapter-row">
          <nav aria-label="Experiments">
            <a href="#tree">01 · The tree</a>
            <a href="#convergence">02 · Convergence</a>
            <a href="#hedge">03 · Delta hedge &amp; American</a>
          </nav>
          <div className="depth" role="group" aria-label="Reading depth">
            <button type="button" aria-pressed={!advanced} onClick={() => setDepth(false)}>Foundation</button>
            <button type="button" aria-pressed={advanced} onClick={() => setDepth(true)}>Advanced</button>
          </div>
        </div>
        <div className="assumptions"><b>One model, all three experiments.</b><span>No dividends, constant rate and volatility, frictionless trading — the paper's setting. The sliders below drive every panel; the tree drawing caps at 7 steps so nodes stay readable, while prices always use your full step count.</span></div>
      </header>

      <section id="tree" className="lab">
        <Heading number="01" title="Up or down. That's the whole world.">Each step the stock multiplies by u or by d = 1/u, chosen so the step's volatility matches σ. Backward induction does the rest: terminal payoffs first, then every node is a discounted weighted average of its children.</Heading>
        <div className="experiment">
          <aside className="controls">
            <p className="eyebrow">THE OPTION</p>
            <div className="button-stack">
              <button type="button" aria-pressed={type === "call"} onClick={() => setType("call")}>Call</button>
              <button type="button" aria-pressed={type === "put"} onClick={() => setType("put")}>Put</button>
              <button type="button" aria-pressed={american} onClick={() => setAmerican(!american)}>{american ? "American (early exercise on)" : "European (exercise at expiry)"}</button>
            </div>
            <Slider id="spot" label="Spot" value={spot} min={50} max={160} step={1} display={v => money(v)} onChange={setSpot} />
            <Slider id="strike" label="Strike" value={strike} min={50} max={160} step={1} display={v => money(v)} onChange={setStrike} />
            <Slider id="vol" label="Volatility σ" value={volatility} min={0.05} max={0.6} step={0.01} display={v => `${(v * 100).toFixed(0)}%`} onChange={setVolatility} />
            <Slider id="rate" label="Risk-free rate" value={rate} min={0} max={0.12} step={0.005} display={v => `${(v * 100).toFixed(1)}%`} onChange={setRate} />
            <Slider id="time" label="Time to expiry" value={time} min={0.1} max={3} step={0.1} display={v => `${v.toFixed(1)} yr`} onChange={setTime} />
            <Slider id="steps" label="Steps" value={steps} min={1} max={200} step={1} display={v => `${v}`} onChange={setSteps} />
          </aside>
          <div className="panel">
            <div className="stats">
              <Stat label={`${american ? "AMERICAN" : "EUROPEAN"} ${type.toUpperCase()} · ${steps} STEPS`}>{money(result.price)}</Stat>
              <Stat label="u / d PER STEP">{num(result.u)} / {num(result.d)}</Stat>
              <Stat label="RISK-NEUTRAL p (UP)">{num(result.p)}</Stat>
            </div>
            <TreeChart tree={tree} steps={treeSteps} />
            <p className="interpretation">Δt = {num(result.dt)} yr. Notice what is <em>not</em> in p: the stock's expected return. Replication (Experiment 03) removes it — p is the up-weight that makes the stock itself grow at the risk-free rate, p·u + (1−p)·d = e<sup>rΔt</sup>.</p>
          </div>
        </div>
        {advanced && <div className="advanced"><h3>Why p is forced: the replication derivation</h3>
          <div className="equations">
            <p>One step: hold Δ shares and B in cash. Match the option in both states:</p>
            <p>Δ·S·u + B·e<sup>rΔt</sup> = V<sub>u</sub>,&nbsp;&nbsp; Δ·S·d + B·e<sup>rΔt</sup> = V<sub>d</sub></p>
            <p>Δ = (V<sub>u</sub> − V<sub>d</sub>) / (S(u − d)),&nbsp;&nbsp; V = Δ·S + B = e<sup>−rΔt</sup>[p·V<sub>u</sub> + (1−p)·V<sub>d</sub>],&nbsp; p = (e<sup>rΔt</sup> − d)/(u − d)</p>
          </div>
          <p>Two states, two instruments (stock and bond): the linear system always has a solution when u ≠ d, so every one-step claim is replicable and its price is the portfolio's cost. Substituting Δ and B and collecting terms turns that cost into a discounted expectation under p. p is not a forecast — it is algebra wearing probability's clothes, and 0 &lt; p &lt; 1 is exactly the no-arbitrage condition d &lt; e<sup>rΔt</sup> &lt; u. Cox, Ross &amp; Rubinstein's calibration u = e<sup>σ√Δt</sup>, d = 1/u matches the log-return variance σ²Δt per step (to first order in Δt), which is what makes the limit in Experiment 02 the right diffusion.</p></div>}
      </section>

      <section id="convergence" className="lab">
        <Heading number="02" title="More steps, Black–Scholes.">Shrink Δt and multiply the steps: the tree's terminal distribution tends to lognormal and the price tends to the Black–Scholes formula — the paper's bridge from arithmetic to the PDE. Drag Steps and watch the gap close.</Heading>
        <div className="experiment">
          <aside className="controls">
            <p className="eyebrow">CONVERGENCE</p>
            <Slider id="steps2" label="Steps" value={steps} min={1} max={200} step={1} display={v => `${v}`} onChange={setSteps} />
            <p className="small">Chart prices the European {type} at every step count up to 200 (same spot, strike, σ, rate and expiry as Experiment 01). The dot marks your current step count.</p>
          </aside>
          <div className="panel">
            <div className="stats">
              <Stat label={`BINOMIAL · ${steps} STEPS`}>{money(european.price)}</Stat>
              <Stat label="BLACK–SCHOLES">{money(bsPrice)}</Stat>
              <Stat label="GAP">{money(Math.abs(european.price - bsPrice))}</Stat>
            </div>
            <ConvergenceChart series={series} bsPrice={bsPrice} steps={steps} />
            <p className="interpretation">At the default settings (S = K = $100, σ = 20%, r = 5%, T = 1) Black–Scholes says $10.45; a few dozen steps already land within a few cents. That is why practitioners could price American options on 1979 hardware: the tree is the formula, discretised.</p>
          </div>
        </div>
        {advanced && <div className="advanced"><h3>Convergence proof sketch</h3>
          <p>Under p, each step's log-return is ±σ√Δt with mean (r − σ²/2)Δt + o(Δt) — expand p = ½ + (r − σ²/2)√Δt/(2σ) + O(Δt) to see it — and variance σ²Δt + o(Δt). By the central limit theorem (Lindeberg, since the steps are uniformly small), the sum over T/Δt steps converges in distribution to Normal((r − σ²/2)T, σ²T): the risk-neutral lognormal law of Black–Scholes. The discounted payoff e<sup>−rT</sup>(S<sub>T</sub> − K)<sup>+</sup> is continuous with at most linear growth, and the tree's S<sub>T</sub> is uniformly integrable (its risk-neutral mean is exactly S·e<sup>rT</sup> for every step count), so expectations converge too — to S·N(d₁) − K·e<sup>−rT</sup>N(d₂). The same argument with the put payoff, or put–call parity, gives the put. Convergence is O(1/steps) with the parity sawtooth visible in the chart; averaging adjacent step counts (or Leisen–Reimer calibration) removes most of it.</p></div>}
      </section>

      <section id="hedge" className="lab">
        <Heading number="03" title="The hedge, and the right to exercise early.">The first step's replicating portfolio is the delta hedge: Δ shares financed by cash. Toggle American and compare — early exercise is worth something for puts, and (without dividends) nothing for calls.</Heading>
        <div className="experiment">
          <aside className="controls">
            <p className="eyebrow">EXERCISE STYLE</p>
            <div className="button-stack">
              <button type="button" aria-pressed={!american} onClick={() => setAmerican(false)}>European</button>
              <button type="button" aria-pressed={american} onClick={() => setAmerican(true)}>American</button>
            </div>
            <p className="small">Try it: switch to a put, drag Spot well below Strike, and turn American on — rust-ringed exercise nodes appear in the tree above and a premium opens below. Then try a call: the premium stays at zero.</p>
          </aside>
          <div className="panel">
            <div className="stats">
              <Stat label="DELTA Δ (SHARES)">{num(result.delta)}</Stat>
              <Stat label={result.cash < 0 ? "BORROWED CASH" : "CASH LENT"}>{money(Math.abs(result.cash))}</Stat>
              <Stat label="EARLY-EXERCISE PREMIUM">{money(premium)}</Stat>
            </div>
            <div className="ensemble"><div><p className="eyebrow">REPLICATION CHECK · FIRST STEP</p><h3>Portfolio = option, both ways</h3>
              <p>Hold {num(result.delta)} shares and {money(result.cash)} cash today (cost {money(result.delta * spot + result.cash)} = the {money(result.price)} price). After one step the portfolio must equal the option value in each state — verify:</p></div>
              <table><thead><tr><th>State</th><th>Stock</th><th>Option</th><th>Portfolio</th></tr></thead>
              <tbody>
                <tr><th>Up</th><td>{money(spot * result.u)}</td><td>{money(result.upValue)}</td><td>{money(result.delta * spot * result.u + result.cash / result.discount)}</td></tr>
                <tr><th>Down</th><td>{money(spot * result.d)}</td><td>{money(result.downValue)}</td><td>{money(result.delta * spot * result.d + result.cash / result.discount)}</td></tr>
              </tbody></table>
            </div>
            <p className="interpretation">{type === "call"
              ? `American call premium here: ${money(premium)}. With no dividends, exercising a call early throws away time value and the interest on the strike, so waiting always wins — the tree proves it node by node.`
              : `American put premium here: ${money(premium)} (${americanPrice.exerciseNodes} exercise nodes in the ${steps}-step tree). Deep in the money, exercising banks the strike now and earns interest on it; that can beat the remaining time value.`}</p>
          </div>
        </div>
        {advanced && <div className="advanced"><h3>Completeness in the finite market, and American = optimal stopping</h3>
          <p>Each node is a two-state, two-instrument market, hence complete: the martingale measure p is unique at every node, so the whole tree has one risk-neutral measure and every claim — path-dependent ones included — is replicable by rebalancing Δ node by node. This is the finite-market shadow of Harrison–Pliska completeness (unique Q ⇔ complete), with none of the stochastic-integral machinery. American pricing replaces the backward recursion with V = max(intrinsic, e<sup>−rΔt</sup>E<sub>p</sub>[V<sub>next</sub>]) — a discrete optimal-stopping (Snell envelope) problem. For a call with r ≥ 0 and no dividends, intrinsic S − K &lt; S − K·e<sup>−rτ</sup> ≤ continuation at every node, so the max never binds before expiry; for a put, K − S can exceed continuation once S is small enough, defining an exercise boundary S*(t) that the rust nodes trace. Delta here is the tree delta (V<sub>u</sub> − V<sub>d</sub>)/(S(u−d)), which converges to N(d₁) for the call as steps grow.</p></div>}
      </section>

      <section className="knowledge">
        <div><p className="eyebrow">CHECK YOURSELF</p><h2>Where did the expected return go?</h2>
          <p className="small">Two investors disagree wildly about the stock's expected return — 5% vs 25%. Both use the same σ, rate and tree. What prices do they get for the call?</p></div>
        <div>
          <div className="answers">
            {["The optimist prices it higher", "Exactly the same price", "The pessimist prices it higher"].map((text, i) =>
              <button key={text} type="button" aria-pressed={answer === i} onClick={() => setAnswer(i)}>{text}</button>)}
          </div>
          {answer !== null && <p className="answer-feedback">{answer === 1
            ? "Right. Replication uses only u, d and the risk-free rate; the physical up-probability never enters. That disappearance is the paper's central surprise."
            : "Not quite. The replicating portfolio's cost depends only on u, d and r — the real-world up probability cancels, so both investors get the same price."}</p>}
        </div>
      </section>

      <section className="glossary"><dl>
        <div><dt>u and d</dt><dd>Up and down multipliers per step: u = e<sup>σ√Δt</sup>, d = 1/u in the CRR calibration.</dd></div>
        <div><dt>Risk-neutral p</dt><dd>p = (e<sup>rΔt</sup> − d)/(u − d): the up-weight under which the stock grows at the risk-free rate. Not a forecast.</dd></div>
        <div><dt>Backward induction</dt><dd>Price terminal payoffs, then fold the tree back node by node with discounted p-averages.</dd></div>
        <div><dt>Early-exercise premium</dt><dd>American price minus European price; positive for puts, zero for non-dividend calls.</dd></div>
      </dl></section>
    </main>
    <PaperContinuation slug="cox-ross-rubinstein-1979" />
  </>;
}

createRoot(document.getElementById("root")).render(<App />);
