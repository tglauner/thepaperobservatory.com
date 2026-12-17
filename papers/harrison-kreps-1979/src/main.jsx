import React, { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { ObservatoryNav, PaperContinuation } from "../../../shared/ObservatoryShell.jsx";
import { buildMarket, feasibleMeasures, arbitragePortfolio, statePrices, nodeCheck, STATES } from "./lib/market.js";
import "./styles.css";

const storageKey = "harrison-kreps-1979-observatory:depth";
function readDepth() { try { return localStorage.getItem(storageKey) === "advanced"; } catch { return false; } }
const money = x => x === null || x === undefined ? "—" : `$${x.toFixed(2)}`;
const prob = x => `${(x * 100).toFixed(1)}%`;
const verdict = status => ({
  "no-arbitrage": "No arbitrage — Q exists",
  boundary: "Boundary — weak arbitrage",
  "arbitrage-high": "Arbitrage — stock too dear",
  "arbitrage-low": "Arbitrage — stock too cheap",
}[status]);

function Slider({ id, label, value, min, max, step, display, onChange }) {
  return <div className="control"><label htmlFor={id}>{label}<output htmlFor={id}>{display(value)}</output></label><input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={display(value)} onChange={e => onChange(Number(e.target.value))} /></div>;
}
function Stat({ label, children }) { return <div className="stat"><span>{label}</span><strong>{children}</strong></div>; }
function Heading({ number, title, children }) {
  return <div className="section-heading"><div><p className="eyebrow">EXPERIMENT {number}</p><h2>{title}</h2></div><p>{children}</p></div>;
}

// The feasible set of martingale measures in the (q_up, q_mid) plane.
// q_down = 1 - q_up - q_mid, so all probabilities form the triangle.
// Inside the no-arbitrage bounds the set is a segment whose interior points
// are equivalent measures; at a bound it collapses to a corner; outside it
// is empty — and that emptiness is the arbitrage.
function MeasureChart({ vertices, status, idSuffix }) {
  const box = { l: 58, r: 690, t: 28, b: 265 };
  const x = v => box.l + v * (box.r - box.l);
  const y = v => box.b - v * (box.b - box.t);
  const seg = vertices.length === 2
    ? `M${x(vertices[0][0])},${y(vertices[0][1])} L${x(vertices[1][0])},${y(vertices[1][1])}` : null;
  const desc = status === "no-arbitrage"
    ? "A line segment inside the probability triangle: its interior points are equivalent martingale measures."
    : status === "boundary"
      ? "A single corner point: a martingale measure exists but assigns probability zero to some states, so it is not equivalent."
      : "No feasible point: the segment has vanished, so no martingale measure exists and arbitrage is present.";
  return <figure className="chart"><svg viewBox="0 0 720 320" role="img" aria-labelledby={`measure-title-${idSuffix} measure-desc-${idSuffix}`}>
    <title id={`measure-title-${idSuffix}`}>Set of martingale measures</title>
    <desc id={`measure-desc-${idSuffix}`}>{desc}</desc>
    {[0, 0.25, 0.5, 0.75, 1].map(v => <g key={v}>
      <line className="grid" x1={x(v)} x2={x(v)} y1={box.t} y2={box.b} />
      <line className="grid" x1={box.l} x2={box.r} y1={y(v)} y2={y(v)} />
      <text x={x(v)} y="285" textAnchor="middle">{v.toFixed(2)}</text>
      <text x={box.l - 10} y={y(v) + 4} textAnchor="end">{v.toFixed(2)}</text>
    </g>)}
    <path className="tangent" d={`M${x(0)},${y(1)} L${x(1)},${y(0)} L${x(0)},${y(0)} Z`} fill="none" />
    {seg && <path className="plot teal" d={seg} />}
    {vertices.map((q, i) => <circle key={i} cx={x(q[0])} cy={y(q[1])} r="6" className="chart-dot" />)}
    {vertices.length === 0 && <g className="empty-mark"><line x1={x(0.42)} x2={x(0.58)} y1={y(0.58)} y2={y(0.42)} /><line x1={x(0.42)} x2={x(0.58)} y1={y(0.42)} y2={y(0.58)} /></g>}
    <text x="374" y="312" textAnchor="middle">q (Up)</text>
    <text x={box.l} y="14">q (Middle)</text>
  </svg><figcaption><div className="legend"><span><i className="teal" />{status === "no-arbitrage" ? "Feasible Q — interior points price the stock and give every state positive probability" : status === "boundary" ? "Only a corner remains — some states get probability zero" : "Empty — no probabilities price this stock"}</span></div>
  <p>The triangle is every probability triple (q<sub>down</sub> = 1 − q<sub>up</sub> − q<sub>mid</sub>). The stock price cuts it with one equation, E<sub>Q</sub>[payoff] = forward price. Move the price and watch the cut slide out of the triangle.</p></figcaption></figure>;
}

function App() {
  const [advanced, setAdvanced] = useState(readDepth);
  const [stockPrice, setStockPrice] = useState(100);
  const [nodePrice, setNodePrice] = useState(115);
  const [answer, setAnswer] = useState(null);

  const market = useMemo(() => buildMarket({ stockPrice }), [stockPrice]);
  const feasible = feasibleMeasures(market);
  const arb = arbitragePortfolio(market);
  const psi = statePrices(market);
  const node = useMemo(() => nodeCheck({ price: nodePrice, payoffs: [140, 120, 100] }), [nodePrice]);

  const setDepth = next => { setAdvanced(next); try { localStorage.setItem(storageKey, next ? "advanced" : "foundation"); } catch { /* private mode */ } };

  return <>
    <a className="skip-link" href="#boundary">Skip to the experiments</a>
    <ObservatoryNav slug="harrison-kreps-1979" />
    <main className="hw-main">
      <header className="hero">
        <p className="eyebrow">THE NO-ARBITRAGE OBSERVATORY · 1979</p>
        <div className="hero-top"><span>HARRISON &amp; KREPS</span></div>
        <h1>No free lunch.<br /><em>One fair coin.</em></h1>
        <div className="hero-bottom">
          <div>
            <p className="lede">A market admits no arbitrage exactly when some reweighting of the states — giving every state positive probability — makes discounted prices fair games. Push the stock price across its boundary below and watch that reweighting cease to exist.</p>
            <p className="source-line">J. Michael Harrison &amp; David M. Kreps, “Martingales and arbitrage in multiperiod securities markets”, <em>Journal of Economic Theory</em> 20(3), 1979, pp. 381–408.<br />
            <a href="https://doi.org/10.1016/0022-0531(79)90043-7">Original source (DOI) ↗</a> · <a href="/">Return to the paper library</a></p>
          </div>
          <div className="hero-seal" aria-hidden="true"><span>FIRST</span><b>FTAP</b><span>NO ARBITRAGE ⇔ ∃ Q ~ P</span></div>
        </div>
        <div className="chapter-row">
          <nav aria-label="Experiments">
            <a href="#boundary">01 · Cross the boundary</a>
            <a href="#portfolio">02 · The free lunch</a>
            <a href="#multiperiod">03 · Every node, every date</a>
          </nav>
          <div className="depth" role="group" aria-label="Reading depth">
            <button type="button" aria-pressed={!advanced} onClick={() => setDepth(false)}>Foundation</button>
            <button type="button" aria-pressed={advanced} onClick={() => setDepth(true)}>Advanced</button>
          </div>
        </div>
        <div className="assumptions"><b>Toy market, exact theorem.</b><span>Three states (Up / Middle / Down), stock pays $130 / $105 / $80, bond pays $1, risk-free rate 5%. Harrison &amp; Kreps prove the general multiperiod version; the geometry you move here is its finite shadow. This is the <em>first</em> fundamental theorem — existence of Q. Whether Q is <em>unique</em> (completeness) is Harrison &amp; Pliska (1981), a different exhibit: here a whole segment of measures is perfectly arbitrage-free.</span></div>
      </header>

      <section id="boundary" className="lab">
        <Heading number="01" title="Push the price. Lose the measure.">The stock can pay at most $130 and at least $80. Discounted at 5%, no-arbitrage confines its price to the open interval ($76.19, $123.81). Inside, a segment of martingale measures prices it; outside, the segment is gone.</Heading>
        <div className="experiment">
          <aside className="controls">
            <p className="eyebrow">THE STOCK PRICE</p>
            <Slider id="price" label="Stock price today" value={stockPrice} min={65} max={140} step={0.5} display={v => money(v)} onChange={setStockPrice} />
            <div className="button-stack">
              <button type="button" onClick={() => setStockPrice(70)}>Too cheap — $70</button>
              <button type="button" onClick={() => setStockPrice(100)}>Comfortable — $100</button>
              <button type="button" onClick={() => setStockPrice(130 / 1.05)}>Exactly at the bound</button>
              <button type="button" onClick={() => setStockPrice(130)}>Too dear — $130</button>
            </div>
            <p className="small">Payoffs $130 / $105 / $80. Forward price = price × 1.05 must be an average of the payoffs under some probabilities — so it must lie between $80 and $130.</p>
          </aside>
          <div className="panel">
            <div className="stats">
              <Stat label="VERDICT">{verdict(feasible.status)}</Stat>
              <Stat label="FORWARD PRICE">{money(market.forwardPrice)}</Stat>
              <Stat label="NO-ARBITRAGE INTERVAL">({money(market.priceBounds.low)}, {money(market.priceBounds.high)})</Stat>
            </div>
            <MeasureChart vertices={feasible.vertices} status={feasible.status} idSuffix="main" />
            <p className="interpretation">{feasible.status === "no-arbitrage"
              ? `At ${money(stockPrice)} the forward price ${money(market.forwardPrice)} is a genuine average of $130, $105 and $80. Every interior point of the segment is an equivalent martingale measure Q: all three states keep positive probability, and E_Q[payoff] discounted is exactly the price. No arbitrage can exist — Experiment 02 shows why.`
              : feasible.status === "boundary"
                ? `At the bound the only feasible measure is a corner: probability 1 on the best state, 0 on the others. That Q is not equivalent to the real-world P — it declares possible states impossible — and a weak arbitrage appears: a zero-cost portfolio that never loses and sometimes wins. Equivalence is not a technicality; it is the theorem.`
                : `At ${money(stockPrice)} the forward price ${money(market.forwardPrice)} is ${feasible.status === "arbitrage-high" ? "above the best possible payoff, $130" : "below the worst possible payoff, $80"}. No average of the payoffs can equal it, so no martingale measure exists. Harrison & Kreps' theorem then guarantees the other side of the coin: an arbitrage portfolio. It is in Experiment 02.`}</p>
          </div>
        </div>
        {advanced && <div className="advanced"><h3>The first fundamental theorem, stated</h3>
          <div className="equations"><p>No arbitrage ⇔ ∃ Q ~ P such that discounted prices are Q-martingales:</p>
          <p>S<sub>t</sub> = E<sub>Q</sub>[ discounted S<sub>t+1</sub> | information at t ], for every asset and date.</p></div>
          <p>Harrison &amp; Kreps call a price system <em>viable</em> when no marketed claim that is nonnegative and somewhere positive can be had for free (with mild regularity), and prove viability is equivalent to the existence of an equivalent martingale measure, under which every marketed claim is worth its discounted Q-expectation. Note what the theorem does <em>not</em> say: Q need not be unique. The segment above is a family of equally valid Q's — the market is incomplete, prices of untraded claims are intervals, and that is Harrison &amp; Pliska's (1981) second theorem, not this one.</p></div>}
      </section>

      <section id="portfolio" className="lab">
        <Heading number="02" title="Empty set, full pockets.">When no Q exists, the theorem is constructive: here is the arbitrage, share by share. When Q does exist, its state prices explain why no such portfolio can be built.</Heading>
        <div className="experiment">
          <aside className="controls">
            <p className="eyebrow">SAME PRICE AS EXPERIMENT 01</p>
            <Slider id="price2" label="Stock price today" value={stockPrice} min={65} max={140} step={0.5} display={v => money(v)} onChange={setStockPrice} />
            <p className="small">Bond pays $1 in every state and costs $0.952. Shorting and borrowing are allowed — the frictionless market of the paper.</p>
          </aside>
          <div className="panel">
            {arb ? <>
              <div className="stats">
                <Stat label="TRADE">{arb.direction === "short-stock" ? "Short 1 stock" : "Buy 1 stock"}</Stat>
                <Stat label="BONDS">{arb.bondUnits >= 0 ? `Buy ${arb.bondUnits.toFixed(2)}` : `Short ${Math.abs(arb.bondUnits).toFixed(2)}`}</Stat>
                <Stat label="COST TODAY">{money(arb.cost)}</Stat>
              </div>
              <div className="ensemble"><div><p className="eyebrow">STATE BY STATE</p><h3>{arb.strict ? "Profit in every state" : "Never loses, sometimes wins"}</h3>
                <p>{arb.direction === "short-stock"
                  ? "Sell the overpriced stock, park the proceeds in bonds. The bonds repay more than the stock can ever be worth."
                  : "Borrow to buy the underpriced stock. Even its worst payoff repays the loan with money left over."} Minimum payoff {money(arb.minPayoff)}, for zero initial cost. That is the arbitrage whose existence the empty feasible set promised.</p></div>
                <table><thead><tr><th>State</th><th>Stock</th><th>Portfolio</th></tr></thead>
                <tbody>{STATES.map((s, i) => <tr key={s}><th>{s}</th><td>{money(market.stockPayoffs[i])}</td><td>{money(arb.payoff[i])}</td></tr>)}</tbody></table>
              </div>
            </> : <>
              <div className="stats">
                {STATES.map((s, i) => <Stat key={s} label={`STATE PRICE ψ (${s.toUpperCase()})`}>${psi[i].toFixed(4)}</Stat>)}
              </div>
              <p className="interpretation">These state prices — ψ = q / 1.05 from the segment's midpoint, q = ({feasible.representative.map(prob).join(", ")}) — value every payoff by ψ<sub>up</sub>·x<sub>up</sub> + ψ<sub>mid</sub>·x<sub>mid</sub> + ψ<sub>down</sub>·x<sub>down</sub>: the stock prices to {money(psi.reduce((s, v, i) => s + v * market.stockPayoffs[i], 0))} and the bond to $0.952. Because every ψ is strictly positive, any portfolio with a nonnegative, somewhere-positive payoff must cost something positive. A zero-cost free lunch would need a nonpositive price for a positive payoff — the hyperplane forbids it. Try to break it with the slider: you must first push a state price to zero, at the boundary.</p>
            </>}
          </div>
        </div>
        {advanced && <div className="advanced"><h3>Why a hyperplane separates arbitrage from prices</h3>
          <p>The proof is convex geometry. Collect every payoff obtainable at zero cost — a subspace — and every payoff that is nonnegative and somewhere positive — an open convex cone. No arbitrage says the two do not meet. The separating hyperplane theorem then gives a linear functional strictly positive on the cone and zero on the zero-cost subspace: exactly the state-price vector ψ &gt; 0 above. Normalising ψ gives Q, and Q ~ P because ψ is positive on every state that P deems possible. In Harrison &amp; Kreps' general setting the same separation is done with Hahn–Banach in a space of random variables, and the functional is represented by a density dQ/dP &gt; 0. The slider is that theorem with the functional analysis stripped to one line in a triangle.</p></div>}
      </section>

      <section id="multiperiod" className="lab">
        <Heading number="03" title="Every node, every date.">The paper is <em>multiperiod</em>: the condition must hold again tomorrow, conditional on what happened. Here is one node of tomorrow's tree — the stock will pay $140 / $120 / $100 the day after. Price it at the node and apply the same test.</Heading>
        <div className="experiment">
          <aside className="controls">
            <p className="eyebrow">TOMORROW'S NODE</p>
            <Slider id="node-price" label="Stock price at the node" value={nodePrice} min={85} max={145} step={0.5} display={v => money(v)} onChange={setNodePrice} />
            <p className="small">Next-period payoffs $140 / $120 / $100, rate 5% per period. No-arbitrage interval at this node: ({money(node.market.priceBounds.low)}, {money(node.market.priceBounds.high)}).</p>
          </aside>
          <div className="panel">
            <div className="stats">
              <Stat label="NODE VERDICT">{verdict(node.status)}</Stat>
              <Stat label="CONDITIONAL FORWARD">{money(node.market.forwardPrice)}</Stat>
              <Stat label="CONDITIONAL Q">{node.representative ? `(${node.representative.map(prob).join(", ")})` : "—"}</Stat>
            </div>
            <MeasureChart vertices={node.vertices} status={node.status} idSuffix="node" />
            <p className="interpretation">{node.status === "no-arbitrage"
              ? "A conditional martingale measure exists at this node: given today's information, tomorrow's discounted price is a fair game. Do this at every node of every date and the conditional measures assemble into one global Q under which the whole discounted price process is a martingale. That assembly is the multiperiod content of the paper's title."
              : "At this node the conditional feasible set has collapsed or vanished, so a trader who reaches this node holds an arbitrage from there — regardless of how clean today's prices were. One bad node anywhere in the tree breaks the global martingale measure."}</p>
          </div>
        </div>
        {advanced && <div className="advanced"><h3>Conditional martingales — and Kreps' later caveat</h3>
          <div className="equations"><p>S<sub>t</sub> = E<sub>Q</sub>[ S<sub>t+1</sub> / (1+r) | F<sub>t</sub> ] at every date t and every history.</p></div>
          <p>Equivalence Q ~ P is what keeps the conditional statement honest at every node: no history P allows is assigned probability zero by Q, so the fair-game property cannot be dodged by declaring a branch impossible. A caveat the paper itself invites: in infinite-dimensional markets, plain absence of arbitrage is too weak — sequences of near-arbitrages can converge to a free lunch. Kreps (1981) therefore strengthened the hypothesis to <em>no free lunch</em>, and Delbaen &amp; Schachermayer (1994) later proved the general theorem under no-free-lunch-with-vanishing-risk. In finite state spaces like this toy, all three conditions coincide, and the segment in the triangle is the whole story.</p></div>}
      </section>

      <section className="knowledge">
        <div><p className="eyebrow">CHECK YOURSELF</p><h2>Price $130 for a $130-max stock?</h2>
          <p className="small">The stock pays $130 / $105 / $80, the rate is 5%, and the quoted price is $130. What does Harrison &amp; Kreps' theorem say?</p></div>
        <div>
          <div className="answers">
            {["Fine — Q puts probability 1 on Up", "Arbitrage: short it, buy bonds", "Fine — the expected payoff is $105"].map((text, i) =>
              <button key={text} type="button" aria-pressed={answer === i} onClick={() => setAnswer(i)}>{text}</button>)}
          </div>
          {answer !== null && <p className="answer-feedback">{answer === 1
            ? "Right. The forward price is $136.50, above the best payoff. No equivalent Q exists, so an arbitrage must: short the stock, hold $136.50 of bonds, and keep at least $6.50 in every state. A Q concentrated on Up is not equivalent to P — and here it does not even price the stock."
            : "Not quite. The forward price is $130 × 1.05 = $136.50, more than the stock can ever pay. No probabilities average $130/$105/$80 to $136.50, so no martingale measure exists — and the theorem guarantees an arbitrage instead."}</p>}
        </div>
      </section>

      <section className="glossary"><dl>
        <div><dt>Arbitrage</dt><dd>A zero-cost portfolio whose payoff is nonnegative in every state and positive in at least one.</dd></div>
        <div><dt>Equivalent measure Q ~ P</dt><dd>Q and the real-world P agree on which events are impossible: every possible state keeps positive Q-probability.</dd></div>
        <div><dt>Martingale measure</dt><dd>Probabilities under which discounted prices are fair games: today's price is the expected discounted payoff.</dd></div>
        <div><dt>State prices / hyperplane</dt><dd>Strictly positive weights ψ valuing every payoff as Σ ψ<sub>s</sub>x<sub>s</sub> — the separating hyperplane whose existence is no-arbitrage.</dd></div>
      </dl></section>
    </main>
    <PaperContinuation slug="harrison-kreps-1979" />
  </>;
}

createRoot(document.getElementById("root")).render(<App />);
