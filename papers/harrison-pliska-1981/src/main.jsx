import React, { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { ObservatoryNav, PaperContinuation } from "../../../shared/ObservatoryShell.jsx";
import { buildMarket, martingaleMeasures, claimPriceInterval, replicate, callPayoff, STATES } from "./lib/market.js";
import "./styles.css";

const storageKey = "harrison-pliska-1981-observatory:depth";
function readDepth() { try { return localStorage.getItem(storageKey) === "advanced"; } catch { return false; } }
const money = x => x === null || x === undefined ? "—" : `$${x.toFixed(2)}`;
const prob = x => `${(x * 100).toFixed(1)}%`;

function Slider({ id, label, value, min, max, step, display, onChange }) {
  return <div className="control"><label htmlFor={id}>{label}<output htmlFor={id}>{display(value)}</output></label><input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={display(value)} onChange={e => onChange(Number(e.target.value))} /></div>;
}
function Stat({ label, children }) { return <div className="stat"><span>{label}</span><strong>{children}</strong></div>; }
function Heading({ number, title, children }) {
  return <div className="section-heading"><div><p className="eyebrow">EXPERIMENT {number}</p><h2>{title}</h2></div><p>{children}</p></div>;
}

// The feasible set of martingale measures, drawn in the (q_up, q_mid) plane.
// q_down = 1 - q_up - q_mid, so the simplex is the triangle under the diagonal.
function MeasureChart({ vertices, unique }) {
  const box = { l: 58, r: 690, t: 28, b: 265 };
  const x = v => box.l + v * (box.r - box.l);
  const y = v => box.b - v * (box.b - box.t);
  const seg = vertices.length === 2
    ? `M${x(vertices[0][0])},${y(vertices[0][1])} L${x(vertices[1][0])},${y(vertices[1][1])}` : null;
  return <figure className="chart"><svg viewBox="0 0 720 320" role="img" aria-labelledby="measure-title measure-desc">
    <title id="measure-title">Set of martingale measures</title>
    <desc id="measure-desc">{unique ? "A single point: the martingale measure is unique and the market is complete." : "A line segment: many martingale measures price the traded assets, so the market is incomplete."}</desc>
    {[0, 0.25, 0.5, 0.75, 1].map(v => <g key={v}>
      <line className="grid" x1={x(v)} x2={x(v)} y1={box.t} y2={box.b} />
      <line className="grid" x1={box.l} x2={box.r} y1={y(v)} y2={y(v)} />
      <text x={x(v)} y="285" textAnchor="middle">{v.toFixed(2)}</text>
      <text x={box.l - 10} y={y(v) + 4} textAnchor="end">{v.toFixed(2)}</text>
    </g>)}
    <path className="tangent" d={`M${x(0)},${y(1)} L${x(1)},${y(0)} L${x(0)},${y(0)} Z`} fill="none" />
    {seg && <path className="plot teal" d={seg} />}
    {vertices.map((q, i) => <circle key={i} cx={x(q[0])} cy={y(q[1])} r="6" className="chart-dot" />)}
    <text x="374" y="312" textAnchor="middle">q (Up)</text>
    <text x={box.l} y="14">q (Middle)</text>
  </svg><figcaption><div className="legend"><span><i className="teal" />{unique ? "The one martingale measure" : "Every point on the segment prices bond and stock"}</span></div>
  <p>The triangle is every probability triple (q<sub>down</sub> = 1 − q<sub>up</sub> − q<sub>mid</sub>). No-arbitrage cuts it down to the teal set. One point means complete; a segment means incomplete.</p></figcaption></figure>;
}

function App() {
  const [advanced, setAdvanced] = useState(readDepth);
  const [includeExtra, setIncludeExtra] = useState(false);
  const [strike, setStrike] = useState(105);
  const [upPayoff, setUpPayoff] = useState(130);
  const [extraPrice, setExtraPrice] = useState(2.86);
  const [answer, setAnswer] = useState(null);

  const stockPayoffs = [upPayoff, 105, 80];
  const market = useMemo(() => buildMarket({ stockPayoffs, includeExtra, extraPrice }), [upPayoff, includeExtra, extraPrice]);
  const measures = martingaleMeasures(market);
  const payoff = callPayoff(strike, stockPayoffs);
  const interval = claimPriceInterval(market, payoff);
  const rep = replicate(market, payoff);

  const setDepth = next => { setAdvanced(next); try { localStorage.setItem(storageKey, next ? "advanced" : "foundation"); } catch { /* private mode */ } };

  return <>
    <a className="skip-link" href="#measures">Skip to the experiments</a>
    <ObservatoryNav />
    <main className="hw-main">
      <header className="hero">
        <p className="eyebrow">THE COMPLETENESS OBSERVATORY · 1981</p>
        <div className="hero-top"><span>HARRISON &amp; PLISKA</span></div>
        <h1>One measure.<br /><em>One price.</em></h1>
        <div className="hero-bottom">
          <div>
            <p className="lede">A market is complete — every payoff can be replicated by trading — exactly when there is only one set of risk-neutral probabilities. Add a traded asset below and watch many prices collapse into one.</p>
            <p className="source-line">J. Michael Harrison &amp; Stanley R. Pliska, “Martingales and stochastic integrals in the theory of continuous trading”, <em>Stochastic Processes and their Applications</em> 11(3), 1981, pp. 215–260.<br />
            <a href="https://doi.org/10.1016/0304-4149(81)90026-0">Original source (DOI) ↗</a> · <a href="/">Return to the paper library</a></p>
          </div>
          <div className="hero-seal" aria-hidden="true"><span>SECOND</span><b>FTAP</b><span>COMPLETE ⇔ UNIQUE Q</span></div>
        </div>
        <div className="chapter-row">
          <nav aria-label="Experiments">
            <a href="#measures">01 · The measure set</a>
            <a href="#interval">02 · Price interval</a>
            <a href="#replication">03 · Replication</a>
          </nav>
          <div className="depth" role="group" aria-label="Reading depth">
            <button type="button" aria-pressed={!advanced} onClick={() => setDepth(false)}>Foundation</button>
            <button type="button" aria-pressed={advanced} onClick={() => setDepth(true)}>Advanced</button>
          </div>
        </div>
        <div className="assumptions"><b>Toy market, exact theorem.</b><span>Three states (Up / Middle / Down), one period, 5% risk-free rate. Harrison &amp; Pliska prove the continuous-time version with stochastic integrals; the linear algebra you move here is its finite shadow. Educational reconstruction — not the paper's own example.</span></div>
      </header>

      <section id="measures" className="lab">
        <Heading number="01" title="Add an asset. Shrink the set.">Bond and stock trade in a three-state world. That is two prices constraining three probabilities — a whole segment of risk-neutral measures fits. Trade one more independent claim and the segment collapses to a point.</Heading>
        <div className="experiment">
          <aside className="controls">
            <p className="eyebrow">TRADED ASSETS</p>
            <div className="button-stack">
              <button type="button" aria-pressed={!includeExtra} onClick={() => setIncludeExtra(false)}>Bond + stock only</button>
              <button type="button" aria-pressed={includeExtra} onClick={() => setIncludeExtra(true)}>Add middle-state claim</button>
            </div>
            <Slider id="up" label="Stock payoff if Up" value={upPayoff} min={110} max={170} step={5} display={v => `$${v}`} onChange={setUpPayoff} />
            {includeExtra && <Slider id="extra" label="Middle claim price" value={extraPrice} min={0} max={12} step={0.01} display={v => money(v)} onChange={setExtraPrice} />}
            <p className="small">Stock: ${upPayoff} / $105 / $80, price $100. Bond pays $1, price $0.952. The middle claim pays $10 only in the Middle state.</p>
          </aside>
          <div className="panel">
            <div className="stats">
              <Stat label="MARTINGALE MEASURES">{!measures.exists ? "None — arbitrage" : measures.unique ? "Exactly one" : "A whole segment"}</Stat>
              <Stat label="MARKET">{!measures.exists ? "Arbitrage" : measures.complete ? "Complete" : "Incomplete"}</Stat>
              <Stat label="ENDPOINTS / POINT">{measures.vertices.map(q => `(${q.map(prob).join(", ")})`).join("  ") || "—"}</Stat>
            </div>
            <MeasureChart vertices={measures.vertices} unique={measures.unique} />
            <p className="interpretation">{!measures.exists
              ? "No probabilities price every asset: that mispricing is an arbitrage. The first fundamental theorem says no-arbitrage and a martingale measure are the same condition."
              : measures.unique
                ? "One measure prices everything. By Harrison & Pliska's second theorem the market is complete: every claim can be replicated, so every claim has one price."
                : "Many measures price the traded assets. The market is incomplete: some claims cannot be replicated, and no-arbitrage alone cannot pin their price."}</p>
          </div>
        </div>
        {advanced && <div className="advanced"><h3>The theorem behind the picture</h3>
          <div className="equations"><p>Q martingale measure: E<sub>Q</sub>[discounted payoff] = price, for every traded asset.</p>
          <p>Complete ⇔ Q unique ⇔ martingale representation property.</p></div>
          <p>Harrison &amp; Pliska model prices as semimartingales and trading gains as stochastic integrals, with admissibility conditions that rule out doubling strategies. In that continuous-time market they show completeness is equivalent to a martingale representation property for the price process — the result now taught as the second fundamental theorem of asset pricing. In this three-state toy the same statement is pure linear algebra: 3 unknown probabilities, one equation per independent asset.</p></div>}
      </section>

      <section id="interval" className="lab">
        <Heading number="02" title="Many measures, a price range.">Price a call option on the stock. In the incomplete market every martingale measure gives a different defensible price; the no-arbitrage answer is the whole interval. Complete the market and the interval collapses.</Heading>
        <div className="experiment">
          <aside className="controls">
            <p className="eyebrow">THE CLAIM</p>
            <Slider id="strike" label="Call strike" value={strike} min={80} max={150} step={5} display={v => `$${v}`} onChange={setStrike} />
            <p className="small">Call payoff by state: {STATES.map((s, i) => `${s} ${money(payoff[i])}`).join(" · ")}. Market setting follows Experiment 01.</p>
          </aside>
          <div className="panel">
            <div className="stats">
              <Stat label="LOWEST NO-ARBITRAGE PRICE">{money(interval.low)}</Stat>
              <Stat label="HIGHEST NO-ARBITRAGE PRICE">{money(interval.high)}</Stat>
              <Stat label="WIDTH">{interval.exists ? money(interval.high - interval.low) : "—"}</Stat>
            </div>
            <p className="interpretation">{!interval.exists
              ? "With no martingale measure there is no no-arbitrage price at all — fix the middle claim's price in Experiment 01."
              : interval.unique
                ? `One price: ${money(interval.low)}. Replication (Experiment 03) forces it — charge more and a counterparty replicates and pockets the difference.`
                : `Any price between ${money(interval.low)} and ${money(interval.high)} is consistent with no-arbitrage. The endpoints are the sub- and super-hedging bounds; picking inside the interval is a modelling choice, not a theorem.`}</p>
          </div>
        </div>
        {advanced && <div className="advanced"><h3>Why endpoints are hedging bounds</h3>
          <p>By linear-programming duality, the supremum of E<sub>Q</sub>[discounted claim] over martingale measures equals the cheapest super-hedge: the least initial capital of a traded portfolio that pays at least the claim in every state. The infimum is the dearest sub-hedge. Harrison &amp; Pliska's continuous-time theory is the infinite-dimensional version of this duality, with stochastic integrals as the portfolios.</p></div>}
      </section>

      <section id="replication" className="lab">
        <Heading number="03" title="Replication is the price.">When the market is complete, the call is literally a portfolio of the traded assets. These are the holdings — check that they match the call in every state, and that the portfolio costs exactly the unique price.</Heading>
        <div className="experiment">
          <aside className="controls">
            <p className="eyebrow">REPLICATION</p>
            <div className="button-stack">
              <button type="button" onClick={() => setIncludeExtra(true)}>Complete the market</button>
              <button type="button" onClick={() => setIncludeExtra(false)}>Remove the third asset</button>
            </div>
            <p className="small">Strike ${strike} (Experiment 02). Holdings can be negative: shorting and borrowing are allowed in the frictionless model.</p>
          </aside>
          <div className="panel">
            {rep ? <>
              <div className="stats">
                {market.assets.map((asset, i) => <Stat key={asset.name} label={asset.name.toUpperCase()}>{rep.holdings[i].toFixed(4)} units</Stat>)}
              </div>
              <div className="ensemble"><div><p className="eyebrow">STATE BY STATE</p><h3>Portfolio payoff = call payoff</h3>
                <p>Portfolio cost today: <b>{money(rep.cost)}</b> — the unique martingale price from Experiment 02.</p></div>
                <table><thead><tr><th>State</th><th>Call</th><th>Portfolio</th></tr></thead>
                <tbody>{STATES.map((s, i) => <tr key={s}><th>{s}</th><td>{money(payoff[i])}</td><td>{money(rep.replicated[i])}</td></tr>)}</tbody></table>
              </div>
            </> : <p className="interpretation">With only bond and stock, no portfolio matches the call in all three states — two instruments cannot span three outcomes. That is incompleteness you can count. Add the middle-state claim and replication becomes exact.</p>}
          </div>
        </div>
        {advanced && <div className="advanced"><h3>From spanning to stochastic integrals</h3>
          <p>In continuous time the holdings become a trading strategy θ<sub>t</sub> and the portfolio value a stochastic integral ∫θ dS. Harrison &amp; Pliska's admissibility conditions keep that integral honest (no doubling strategies). Black–Scholes is the complete case: one Brownian risk, one traded stock, unique Q, every claim replicable — which is why the formula gives one price.</p></div>}
      </section>

      <section className="knowledge">
        <div><p className="eyebrow">CHECK YOURSELF</p><h2>More risks than instruments?</h2>
          <p className="small">A desk trades bond and stock, but the world has three states. A client asks for the unique no-arbitrage price of a middle-state digital. What does the theory say?</p></div>
        <div>
          <div className="answers">
            {["It exists — Black–Scholes gives it", "There is an interval of prices", "The price is zero"].map((text, i) =>
              <button key={text} type="button" aria-pressed={answer === i} onClick={() => setAnswer(i)}>{text}</button>)}
          </div>
          {answer !== null && <p className="answer-feedback">{answer === 1
            ? "Right. Two instruments, three states: many martingale measures, an interval of defensible prices. Uniqueness returns only when a third independent asset trades."
            : "Not quite. Two instruments cannot span three states, so the martingale measure is not unique and no-arbitrage gives an interval, not a point."}</p>}
        </div>
      </section>

      <section className="glossary"><dl>
        <div><dt>Complete market</dt><dd>Every contingent claim can be replicated by trading the available assets.</dd></div>
        <div><dt>Martingale measure Q</dt><dd>Risk-neutral probabilities under which discounted prices are fair games: expected discounted payoff equals price.</dd></div>
        <div><dt>Replication</dt><dd>A portfolio of traded assets whose payoff matches the claim in every state. Its cost is the claim's price.</dd></div>
        <div><dt>Super-hedge</dt><dd>The cheapest traded portfolio paying at least the claim everywhere; its cost is the top of the price interval.</dd></div>
      </dl></section>
    </main>
    <PaperContinuation slug="harrison-pliska-1981" />
  </>;
}

createRoot(document.getElementById("root")).render(<App />);
