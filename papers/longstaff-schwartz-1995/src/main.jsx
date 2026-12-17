import React, { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { ObservatoryNav, PaperContinuation } from "../../../shared/ObservatoryShell.jsx";
import { survivalProb, riskyZeroPrice, creditSpreadBp, spreadCurve, floatingPrice, discountMarginBp, duration, riskFreeDuration } from "./lib/credit.js";
import "./styles.css";

const storageKey = "longstaff-schwartz-1995-observatory:depth";
function readDepth() { try { return localStorage.getItem(storageKey) === "advanced"; } catch { return false; } }
const money = x => `$${x.toFixed(2)}`;
const bp = x => `${Math.round(x)} bp`;
const pct = x => `${(x * 100).toFixed(1)}%`;

function Slider({ id, label, value, min, max, step, display, onChange }) {
  return <div className="control"><label htmlFor={id}>{label}<output htmlFor={id}>{display(value)}</output></label><input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={display(value)} onChange={e => onChange(Number(e.target.value))} /></div>;
}
function Stat({ label, children }) { return <div className="stat"><span>{label}</span><strong>{children}</strong></div>; }
function Heading({ number, title, children }) {
  return <div className="section-heading"><div><p className="eyebrow">EXPERIMENT {number}</p><h2>{title}</h2></div><p>{children}</p></div>;
}
function LineChart({ series, yLabel }) {
  const all = series.flatMap(s => s.points);
  const maxY = Math.max(...all.map(p => p.y), 1) * 1.15;
  const minX = Math.min(...all.map(p => p.x)), maxX = Math.max(...all.map(p => p.x));
  const box = { l: 58, r: 690, t: 28, b: 265 };
  const x = v => box.l + (v - minX) / (maxX - minX) * (box.r - box.l);
  const y = v => box.b - v / maxY * (box.b - box.t);
  const path = pts => pts.map((p, i) => `${i ? "L" : "M"}${x(p.x)},${y(p.y)}`).join(" ");
  return <figure className="chart"><svg viewBox="0 0 720 320" role="img" aria-label={yLabel}>
    {[0, 0.25, 0.5, 0.75, 1].map(f => <g key={f}>
      <line className="grid" x1={box.l} x2={box.r} y1={y(maxY * f / 1.15)} y2={y(maxY * f / 1.15)} />
      <text x={box.l - 10} y={y(maxY * f / 1.15) + 4} textAnchor="end">{Math.round(maxY * f / 1.15)}</text>
    </g>)}
    {series.map(s => <path key={s.name} className={`plot ${s.cls}`} d={path(s.points)} fill="none" />)}
    {series.map(s => s.points.map((p, i) => <circle key={s.name + i} cx={x(p.x)} cy={y(p.y)} r="4" className="chart-dot" />))}
    <text x="374" y="312" textAnchor="middle">{series[0].xLabel}</text>
    <text x={box.l} y="14">{yLabel}</text>
  </svg><figcaption><div className="legend">{series.map(s => <span key={s.name}><i className={s.cls} />{s.name}</span>)}</div></figcaption></figure>;
}

function App() {
  const [advanced, setAdvanced] = useState(readDepth);
  const [rho, setRho] = useState(0);
  const [sigma, setSigma] = useState(0.25);
  const [leverage, setLeverage] = useState(2);
  const [writedown, setWritedown] = useState(0.5);
  const [rate, setRate] = useState(0.05);
  const [maturity, setMaturity] = useState(5);
  const [kind, setKind] = useState("fixed");
  const [answer, setAnswer] = useState(null);
  const base = { leverage, sigma, rho, r: rate, writedown };
  const curve = useMemo(() => spreadCurve(base), [leverage, sigma, rho, rate, writedown]);
  const at = { ...base, T: maturity };
  const spread = creditSpreadBp(at);
  const price = kind === "fixed" ? riskyZeroPrice(at) : floatingPrice(at);
  const dur = duration(at, kind);
  const rfDur = riskFreeDuration(at);
  const rhoCurve = [-0.5, 0, 0.5].map(rr => ({
    name: `ρ = ${rr > 0 ? "+" : ""}${rr.toFixed(1)}`, cls: rr < 0 ? "rust" : rr > 0 ? "teal" : "gold", xLabel: "Short rate r (%)",
    points: [0.01, 0.03, 0.05, 0.07, 0.09].map(r => ({ x: r * 100, y: creditSpreadBp({ ...base, rho: rr, r, T: maturity }) })),
  }));
  const setDepth = next => { setAdvanced(next); try { localStorage.setItem(storageKey, next ? "advanced" : "foundation"); } catch { /* private mode */ } };

  return <>
    <a className="skip-link" href="#spread">Skip to the experiments</a>
    <ObservatoryNav />
    <main className="hw-main">
      <header className="hero">
        <p className="eyebrow">THE RISKY DEBT OBSERVATORY · 1995</p>
        <div className="hero-top"><span>LONGSTAFF &amp; SCHWARTZ</span></div>
        <h1>Default risk.<br /><em>Rate risk. Together.</em></h1>
        <div className="hero-bottom">
          <div>
            <p className="lede">Merton priced default with interest rates held still. Longstaff &amp; Schwartz let the firm and the rate move together — and found the correlation between them moves the credit spread, the duration, and the hedge.</p>
            <p className="source-line">Francis A. Longstaff &amp; Eduardo S. Schwartz, “A Simple Approach to Valuing Risky Fixed and Floating Rate Debt”, <em>The Journal of Finance</em> 50(3), 1995, pp. 789–819.<br />
            <a href="https://doi.org/10.1111/j.1540-6261.1995.tb04037.x">Original source (DOI) ↗</a> · <a href="/">Return to the paper library</a></p>
          </div>
          <div className="hero-seal" aria-hidden="true"><span>SPREAD</span><b>ρ</b><span>CORRELATION PRICES</span></div>
        </div>
        <div className="chapter-row">
          <nav aria-label="Experiments">
            <a href="#spread">01 · Spread curve</a>
            <a href="#fixed-floating">02 · Fixed vs floating</a>
            <a href="#correlation">03 · Correlation &amp; duration</a>
          </nav>
          <div className="depth" role="group" aria-label="Reading depth">
            <button type="button" aria-pressed={!advanced} onClick={() => setDepth(false)}>Foundation</button>
            <button type="button" aria-pressed={advanced} onClick={() => setDepth(true)}>Advanced</button>
          </div>
        </div>
        <div className="assumptions"><b>Reconstruction, labelled.</b><span>Firm value races a default barrier (Black &amp; Cox style) while the short rate mean-reverts (Vasicek style). The labs keep the paper's two mechanisms — higher rates lift firm-value drift and cut default risk; correlation widens the spread — in a simplified first-passage model, not the paper's closed form.</span></div>
      </header>

      <section id="spread" className="lab">
        <Heading number="01" title="The spread has a shape.">Move leverage, volatility and priority. The credit-spread term structure rises, humps, and falls — short bonds are safe because default needs time; very long bonds average the risk out.</Heading>
        <div className="experiment">
          <aside className="controls">
            <p className="eyebrow">THE FIRM</p>
            <Slider id="lev" label="Firm value / barrier" value={leverage} min={1.1} max={5} step={0.1} display={v => `${v.toFixed(1)}×`} onChange={setLeverage} />
            <Slider id="sig" label="Asset volatility" value={sigma} min={0.1} max={0.45} step={0.01} display={pct} onChange={setSigma} />
            <Slider id="w" label="Writedown in default" value={writedown} min={0} max={0.95} step={0.05} display={pct} onChange={setWritedown} />
            <p className="small">Writedown w is the paper's priority parameter: senior debt has small w, junior debt large w. Priority matters most at medium maturities.</p>
          </aside>
          <div className="panel">
            <div className="stats">
              <Stat label="5-YEAR SPREAD">{bp(creditSpreadBp({ ...base, T: 5 }))}</Stat>
              <Stat label="PEAK SPREAD">{bp(Math.max(...curve.map(c => c.spreadBp)))}</Stat>
              <Stat label="5-YEAR SURVIVAL">{pct(survivalProb({ ...base, T: 5 }))}</Stat>
            </div>
            <LineChart yLabel="Credit spread (bp)" series={[{ name: "Spread by maturity", cls: "teal", xLabel: "Maturity (years)", points: curve.map(c => ({ x: c.T, y: c.spreadBp })) }]} />
            <p className="interpretation">At {leverage.toFixed(1)}× cover and {pct(sigma)} volatility the market charges {bp(creditSpreadBp({ ...base, T: 5 }))} over risk-free for five years. Raise volatility and the hump grows fast — in the paper, asset variance 0.04 → 0.09 lifts the maximum spread from about 60 to about 300 bp.</p>
          </div>
        </div>
        {advanced && <div className="advanced"><h3>First passage, not just terminal value</h3>
          <div className="equations"><p>Default time τ = first t with V<sub>t</sub> = K. Survival Q = Φ((x+μT)/s√T) − e<sup>−2μx/s²</sup>Φ((−x+μT)/s√T), x = ln(V/K).</p>
          <p>Risky zero = risk-free zero × [Q + (1−w)(1−Q)] in this reconstruction.</p></div>
          <p>Black &amp; Cox (1976) made default a barrier crossing; Longstaff &amp; Schwartz add a Vasicek short rate correlated with firm value and allow recovery to deviate from strict absolute priority through the writedown w. Their closed forms price fixed and floating coupons of any maturity from the same two state variables, V and r.</p></div>}
      </section>

      <section id="fixed-floating" className="lab">
        <Heading number="02" title="Same default. Different bond.">Flip between a fixed-rate zero and a floating-rate note. The floater's coupons reset with the rate, so it sheds interest-rate duration — but every basis point of credit risk stays.</Heading>
        <div className="experiment">
          <aside className="controls">
            <p className="eyebrow">THE BOND</p>
            <div className="button-stack">
              <button type="button" aria-pressed={kind === "fixed"} onClick={() => setKind("fixed")}>Fixed-rate zero</button>
              <button type="button" aria-pressed={kind === "floating"} onClick={() => setKind("floating")}>Floating-rate note</button>
            </div>
            <Slider id="mat" label="Maturity" value={maturity} min={1} max={10} step={1} display={v => `${v} yrs`} onChange={setMaturity} />
            <Slider id="rate" label="Short rate r" value={rate} min={0.01} max={0.1} step={0.005} display={pct} onChange={setRate} />
          </aside>
          <div className="panel">
            <div className="stats">
              <Stat label="PRICE PER 100">{money(price)}</Stat>
              <Stat label={kind === "fixed" ? "CREDIT SPREAD" : "DISCOUNT MARGIN"}>{bp(kind === "fixed" ? spread : discountMarginBp(at))}</Stat>
              <Stat label="DURATION">{dur.toFixed(2)} yrs</Stat>
            </div>
            <p className="interpretation">{kind === "fixed"
              ? `The fixed bond carries both risks: duration ${dur.toFixed(2)} years, already shorter than the risk-free ${rfDur.toFixed(2)} — rising rates discount harder but also pull the firm away from the barrier.`
              : `The floater prices near par minus the credit loss: discount margin ${bp(discountMarginBp(at))}, duration ${dur.toFixed(2)} years. Rate risk is gone; default risk is untouched. Pricing both in one framework was a first in 1995.`}</p>
          </div>
        </div>
        {advanced && <div className="advanced"><h3>Why the floater is not trivial</h3>
          <p>A floating coupon pays r times a risky discount payoff, and r is correlated with the firm's distance to default — so the coupon's value needs a covariance correction (the paper's C(r,t) term). Even with instantaneous correlation ρ = 0, the drift of firm value contains r, inducing correlation over any discrete interval. “Floating = risk-free plus spread” is an approximation, not an identity.</p></div>}
      </section>

      <section id="correlation" className="lab">
        <Heading number="03" title="Correlation moves the spread.">The paper's signature result: spreads narrow as the rate level rises, and widen as the correlation between firm value and rates rises — about 27 bp at eight years as ρ goes from −0.5 to +0.5.</Heading>
        <div className="experiment">
          <aside className="controls">
            <p className="eyebrow">CORRELATION</p>
            <Slider id="rho" label="ρ (firm value, rates)" value={rho} min={-0.8} max={0.8} step={0.05} display={v => v.toFixed(2)} onChange={setRho} />
            <p className="small">Maturity {maturity} years (Experiment 02). Moody's data in the paper: spreads are negatively related to interest rates, and risky durations depend on ρ — both consistent with the model.</p>
          </aside>
          <div className="panel">
            <div className="stats">
              <Stat label="SPREAD AT YOUR ρ">{bp(spread)}</Stat>
              <Stat label="ρ SWING −0.5 → +0.5">{bp(creditSpreadBp({ ...at, rho: 0.5 }) - creditSpreadBp({ ...at, rho: -0.5 }))}</Stat>
              <Stat label="RISKY vs RISK-FREE DURATION">{dur.toFixed(2)} / {rfDur.toFixed(2)}</Stat>
            </div>
            <LineChart yLabel="Credit spread (bp)" series={rhoCurve} />
            <p className="interpretation">Every curve slopes down: higher rates mean faster risk-neutral drift away from the barrier, so less default risk to compensate. And the whole curve shifts up with ρ — positive correlation fattens the distribution of future firm value, because the drift itself becomes a correlated random variable.</p>
          </div>
        </div>
        {advanced && <div className="advanced"><h3>Duration can turn negative</h3>
          <p>For debt very close to the barrier, the drift effect can beat the discount effect: price rises with r and duration goes negative (the paper's Figure 1, maturities under three years). Push leverage toward 1.1× in Experiment 01 and watch duration in Experiment 02 shrink toward zero. A hedge built on risk-free duration over-hedges — the practical sting of the paper.</p></div>}
      </section>

      <section className="knowledge">
        <div><p className="eyebrow">CHECK YOURSELF</p><h2>Rates rise. Spread?</h2>
          <p className="small">The short rate jumps from 3% to 7%, firm value unchanged today. In Longstaff &amp; Schwartz, what happens to the credit spread — and what did Moody's data show?</p></div>
        <div>
          <div className="answers">
            {["Spread widens — higher rates, more stress", "Spread narrows — drift pulls the firm from the barrier", "Spread is unchanged — default is separate"].map((text, i) =>
              <button key={text} type="button" aria-pressed={answer === i} onClick={() => setAnswer(i)}>{text}</button>)}
          </div>
          {answer !== null && <p className="answer-feedback">{answer === 1
            ? "Right. Higher r raises the risk-neutral drift of firm value, cutting default probability — spreads narrow, exactly the negative relation in the Moody's data."
            : "Not in this model. Higher rates raise firm-value drift away from the barrier, so default risk and the spread fall — the paper's Moody's evidence agrees."}</p>}
        </div>
      </section>

      <section className="glossary"><dl>
        <div><dt>Default barrier K</dt><dd>The firm-value level that triggers default on first touch — Black &amp; Cox's covenant-style trigger.</dd></div>
        <div><dt>Writedown w</dt><dd>Fraction of face lost in default; encodes priority. Senior debt: small w. Junior: large w.</dd></div>
        <div><dt>Credit spread</dt><dd>Risky yield minus risk-free yield. Here it depends on leverage, volatility, priority, rate level and ρ.</dd></div>
        <div><dt>Discount margin</dt><dd>The spread over the floating rate that prices a floater — its credit compensation with rate risk removed.</dd></div>
      </dl></section>
    </main>
    <PaperContinuation slug="longstaff-schwartz-1995" />
  </>;
}

createRoot(document.getElementById("root")).render(<App />);
