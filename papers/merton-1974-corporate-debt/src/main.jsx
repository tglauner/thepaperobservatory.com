import React, { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { ObservatoryNav, PaperContinuation } from "../../../shared/ObservatoryShell.jsx";
import { merton, spreadCurve, payoffAtMaturity } from "./lib/merton.js";
import "./styles.css";

const storageKey = "merton-1974-corporate-debt-observatory:depth";
function readDepth() { try { return localStorage.getItem(storageKey) === "advanced"; } catch { return false; } }
const money = x => x === null || x === undefined ? "—" : `$${x.toFixed(2)}`;
const pct = (x, digits = 1) => `${(x * 100).toFixed(digits)}%`;
const bp = x => `${Math.round(x * 10000)} bp`;
const FIRM_VALUE = 100;

function Slider({ id, label, value, min, max, step, display, onChange }) {
  return <div className="control"><label htmlFor={id}>{label}<output htmlFor={id}>{display(value)}</output></label><input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={display(value)} onChange={e => onChange(Number(e.target.value))} /></div>;
}
function Stat({ label, children }) { return <div className="stat"><span>{label}</span><strong>{children}</strong></div>; }
function Heading({ number, title, children }) {
  return <div className="section-heading"><div><p className="eyebrow">EXPERIMENT {number}</p><h2>{title}</h2></div><p>{children}</p></div>;
}

// Terminal payoffs: equity is a call on the firm struck at the debt face;
// risky debt is the firm value capped at the face.
function PayoffChart({ face }) {
  const box = { l: 58, r: 690, t: 28, b: 265 };
  const maxV = 200;
  const x = v => box.l + (v / maxV) * (box.r - box.l);
  const y = v => box.b - (v / maxV) * (box.b - box.t);
  const pts = payoff => Array.from({ length: 81 }, (_, i) => {
    const vt = (i / 80) * maxV;
    return `${i === 0 ? "M" : "L"}${x(vt).toFixed(1)},${y(payoff(vt)).toFixed(1)}`;
  }).join(" ");
  return <figure className="chart"><svg viewBox="0 0 720 320" role="img" aria-labelledby="payoff-title payoff-desc">
    <title id="payoff-title">Equity and debt payoffs at maturity</title>
    <desc id="payoff-desc">Equity receives nothing below the debt face value of {face} and the surplus above it. Debt receives the whole firm value below the face and is capped at the face above it.</desc>
    {[0, 50, 100, 150, 200].map(v => <g key={v}>
      <line className="grid" x1={x(v)} x2={x(v)} y1={box.t} y2={box.b} />
      <line className="grid" x1={box.l} x2={box.r} y1={y(v)} y2={y(v)} />
      <text x={x(v)} y="285" textAnchor="middle">{v}</text>
      <text x={box.l - 10} y={y(v) + 4} textAnchor="end">{v}</text>
    </g>)}
    <path className="tangent dashed" d={pts(vt => vt)} fill="none" />
    <path className="plot rust" d={pts(vt => payoffAtMaturity(vt, face).debt)} fill="none" />
    <path className="plot teal" d={pts(vt => payoffAtMaturity(vt, face).equity)} fill="none" />
    <line className="marker" x1={x(face)} x2={x(face)} y1={box.t} y2={box.b} />
    <text x={x(face)} y="18" textAnchor="middle">face D = {face}</text>
    <text x="374" y="312" textAnchor="middle">Firm value at maturity V_T ($)</text>
    <text x={box.l} y="14">Payoff ($)</text>
  </svg><figcaption><div className="legend">
    <span><i className="teal" />Equity = max(V_T − D, 0), a call on the firm</span>
    <span><i className="rust" />Risky debt = min(V_T, D)</span>
    <span><i className="tangent dashed" />The firm itself</span></div>
  <p>Left of the face value the firm defaults: shareholders walk away with nothing and bondholders take the firm. Right of it, bondholders are paid in full and shareholders keep the surplus. The two payoffs always add to the firm.</p></figcaption></figure>;
}

// Credit spread as a function of debt maturity, holding the firm fixed.
function SpreadChart({ params, time }) {
  const maturities = useMemo(() => Array.from({ length: 80 }, (_, i) => 0.1 + (i / 79) * 19.9), []);
  const curve = useMemo(() => spreadCurve(params, maturities), [params, maturities]);
  const maxSpread = Math.max(...curve.map(row => row.spread), 0.005);
  const box = { l: 58, r: 690, t: 28, b: 265 };
  const x = v => box.l + (v / 20) * (box.r - box.l);
  const y = v => box.b - (v / maxSpread) * (box.b - box.t);
  const path = curve.map((row, i) => `${i === 0 ? "M" : "L"}${x(row.time).toFixed(1)},${y(row.spread).toFixed(1)}`).join(" ");
  const here = merton({ ...params, time });
  const peak = curve.reduce((a, b) => (b.spread > a.spread ? b : a));
  return <figure className="chart"><svg viewBox="0 0 720 320" role="img" aria-labelledby="spread-title spread-desc">
    <title id="spread-title">Credit spread term structure</title>
    <desc id="spread-desc">Spread over the risk-free rate by maturity. It peaks near {peak.time.toFixed(1)} years at {bp(peak.spread)}; at the selected maturity of {time} years it is {bp(here.spread)}.</desc>
    {[0, 5, 10, 15, 20].map(v => <g key={v}>
      <line className="grid" x1={x(v)} x2={x(v)} y1={box.t} y2={box.b} />
      <text x={x(v)} y="285" textAnchor="middle">{v}y</text>
    </g>)}
    {[0, 0.5, 1].map(f => <g key={f}>
      <line className="grid" x1={box.l} x2={box.r} y1={y(f * maxSpread)} y2={y(f * maxSpread)} />
      <text x={box.l - 10} y={y(f * maxSpread) + 4} textAnchor="end">{Math.round(f * maxSpread * 10000)}</text>
    </g>)}
    <path className="plot teal" d={path} fill="none" />
    <line className="marker" x1={x(time)} x2={x(time)} y1={box.t} y2={box.b} />
    <circle cx={x(time)} cy={y(here.spread)} r="6" className="chart-dot" />
    <text x="374" y="312" textAnchor="middle">Debt maturity (years)</text>
    <text x={box.l} y="14">Spread (bp)</text>
  </svg><figcaption><div className="legend"><span><i className="teal" />Spread over the risk-free rate, same firm at every maturity</span></div>
  <p>Peak {bp(peak.spread)} near {peak.time.toFixed(1)} years. A safe firm's curve rises with maturity, a distressed firm's falls, and in between it humps — the shape is a leverage reading, not a free parameter.</p></figcaption></figure>;
}

// Physical vs risk-neutral default probability as two bars.
function ProbabilityChart({ pdPhysical, pdRiskNeutral }) {
  const box = { l: 58, r: 690, t: 28, b: 265 };
  const maxP = Math.max(pdPhysical, pdRiskNeutral, 0.05) * 1.15;
  const y = v => box.b - (v / maxP) * (box.b - box.t);
  const bars = [
    { label: "Physical (real-world drift μ)", value: pdPhysical, cls: "teal", cx: 240 },
    { label: "Risk-neutral (drift = r, for pricing)", value: pdRiskNeutral, cls: "rust", cx: 500 },
  ];
  return <figure className="chart"><svg viewBox="0 0 720 320" role="img" aria-labelledby="pd-title pd-desc">
    <title id="pd-title">Physical versus risk-neutral default probability</title>
    <desc id="pd-desc">Physical default probability {pct(pdPhysical)}; risk-neutral default probability {pct(pdRiskNeutral)}.</desc>
    {[0, 0.5, 1].map(f => <g key={f}>
      <line className="grid" x1={box.l} x2={box.r} y1={y(f * maxP)} y2={y(f * maxP)} />
      <text x={box.l - 10} y={y(f * maxP) + 4} textAnchor="end">{pct(f * maxP, 0)}</text>
    </g>)}
    {bars.map(bar => <g key={bar.label}>
      <rect x={bar.cx - 70} y={y(bar.value)} width="140" height={box.b - y(bar.value)} className={`bar ${bar.cls}`} />
      <text x={bar.cx} y={y(bar.value) - 10} textAnchor="middle">{pct(bar.value)}</text>
      <text x={bar.cx} y="290" textAnchor="middle">{bar.label}</text>
    </g>)}
    <text x={box.l} y="14">P(default at maturity)</text>
  </svg><figcaption><p>Same firm, same maturity, two drifts. Prices and spreads are set by the risk-neutral bar; forecasts and capital are about the physical one. Confusing them overstates default risk whenever μ &gt; r.</p></figcaption></figure>;
}

function App() {
  const [advanced, setAdvanced] = useState(readDepth);
  const [face, setFace] = useState(70);
  const [volatility, setVolatility] = useState(0.25);
  const [time, setTime] = useState(5);
  const [rate, setRate] = useState(0.03);
  const [drift, setDrift] = useState(0.08);
  const [answer, setAnswer] = useState(null);

  const params = useMemo(
    () => ({ firmValue: FIRM_VALUE, face, rate, volatility, time, drift }),
    [face, rate, volatility, time, drift]);
  const m = merton(params);

  const setDepth = next => { setAdvanced(next); try { localStorage.setItem(storageKey, next ? "advanced" : "foundation"); } catch { /* private mode */ } };

  return <>
    <a className="skip-link" href="#split">Skip to the experiments</a>
    <ObservatoryNav slug="merton-1974-corporate-debt" />
    <main className="hw-main">
      <header className="hero">
        <p className="eyebrow">THE STRUCTURAL CREDIT OBSERVATORY · 1974</p>
        <div className="hero-top"><span>ROBERT C. MERTON</span></div>
        <h1>Equity is a call.<br /><em>Debt is short a put.</em></h1>
        <div className="hero-bottom">
          <div>
            <p className="lede">One year after Black–Scholes, Merton pointed the formula at the firm itself: shareholders own a call option on the company's assets, struck at the face value of its debt — and the credit spread is the price of the default put bondholders have sold them. Move leverage and volatility and watch the spread curve change shape.</p>
            <p className="source-line">Robert C. Merton, “On the Pricing of Corporate Debt: The Risk Structure of Interest Rates”, <em>The Journal of Finance</em> 29(2), 1974, pp. 449–470.<br />
            <a href="https://doi.org/10.1111/j.1540-6261.1974.tb03058.x">Original source (DOI) ↗</a> · <a href="/">Return to the paper library</a></p>
          </div>
          <div className="hero-seal" aria-hidden="true"><span>DISTANCE TO</span><b>DD</b><span>DEFAULT, IN SIGMAS</span></div>
        </div>
        <div className="chapter-row">
          <nav aria-label="Experiments">
            <a href="#split">01 · Split the firm</a>
            <a href="#spread">02 · The spread curve</a>
            <a href="#default">03 · Two default probabilities</a>
          </nav>
          <div className="depth" role="group" aria-label="Reading depth">
            <button type="button" aria-pressed={!advanced} onClick={() => setDepth(false)}>Foundation</button>
            <button type="button" aria-pressed={advanced} onClick={() => setDepth(true)}>Advanced</button>
          </div>
        </div>
        <div className="assumptions"><b>One firm, one debt issue.</b><span>Firm value V = $100 today, a single zero-coupon debt issue of face D maturing in T years, constant asset volatility and risk-free rate, default possible only at maturity. That is Merton's 1974 model exactly — its simplifications are the lesson of Experiment 03. Educational reconstruction with illustrative numbers.</span></div>
      </header>

      <section id="split" className="lab">
        <Heading number="01" title="Split the firm in two.">Black–Scholes priced options on a stock. Merton's move is to notice the stock already is an option: limited liability means shareholders can hand the firm to bondholders instead of paying D. Price that call and the debt is whatever is left of the $100.</Heading>
        <div className="experiment">
          <aside className="controls">
            <p className="eyebrow">THE FIRM (V = $100)</p>
            <Slider id="face" label="Debt face value D (leverage)" value={face} min={20} max={160} step={5} display={v => `$${v}`} onChange={setFace} />
            <Slider id="vol" label="Asset volatility σ" value={volatility} min={0.05} max={0.8} step={0.01} display={v => pct(v, 0)} onChange={setVolatility} />
            <Slider id="time" label="Debt maturity T" value={time} min={0.25} max={15} step={0.25} display={v => `${v}y`} onChange={setTime} />
            <Slider id="rate" label="Risk-free rate r" value={rate} min={0} max={0.1} step={0.005} display={v => pct(v)} onChange={setRate} />
            <p className="small">Quasi-debt ratio d = D·e<sup>−rT</sup>/V = {m.quasiDebtRatio.toFixed(3)}: discounted leverage, the one number the spread really depends on.</p>
          </aside>
          <div className="panel">
            <div className="stats">
              <Stat label="EQUITY (CALL ON FIRM)">{money(m.equity)}</Stat>
              <Stat label="RISKY DEBT">{money(m.debt)}</Stat>
              <Stat label="EQUITY + DEBT">{money(m.equity + m.debt)}</Stat>
            </div>
            <div className="split-bar" role="img" aria-label={`Equity ${money(m.equity)} and risky debt ${money(m.debt)} of the $100 firm`}>
              <span className="split-equity" style={{ width: `${m.equity}%` }}>Equity {pct(m.equity / 100, 0)}</span>
              <span className="split-debt" style={{ width: `${m.debt}%` }}>Debt {pct(m.debt / 100, 0)}</span>
            </div>
            <PayoffChart face={face} />
            <p className="interpretation">Risk-free debt with this face and maturity would be worth {money(m.riskFreeDebt)}. The risky debt is worth {money(m.debt)} — the {money(m.defaultPut)} difference is the default put: bondholders are short insurance against the firm being worth less than ${face} at maturity. Raise σ and equity gains at bondholders' expense, even though the firm is still worth $100. That is the asset-substitution incentive, priced.</p>
          </div>
        </div>
        {advanced && <div className="advanced"><h3>The structural equations</h3>
          <div className="equations">
            <p>d = D·e<sup>−rT</sup> / V (quasi-debt ratio);&nbsp; d<sub>1</sub> = [−ln d + ½σ²T] / (σ√T);&nbsp; d<sub>2</sub> = d<sub>1</sub> − σ√T</p>
            <p>Equity = V·N(d<sub>1</sub>) − D·e<sup>−rT</sup>·N(d<sub>2</sub>) = {money(m.equity)}&nbsp; (d<sub>1</sub> = {m.d1?.toFixed(3)}, d<sub>2</sub> = {m.d2?.toFixed(3)})</p>
            <p>Risky debt = V·N(−d<sub>1</sub>) + D·e<sup>−rT</sup>·N(d<sub>2</sub>) = D·e<sup>−rT</sup>·[N(d<sub>2</sub>) + (1/d)·N(−d<sub>1</sub>)] = {money(m.debt)}</p>
          </div>
          <p>Merton writes the same formulas with h<sub>1</sub>, h<sub>2</sub> and shows the debt value depends on the firm only through d and σ²T. Note what is not an input: the firm's expected return μ. As in Black–Scholes, hedging removes it from prices — it returns in Experiment 03, where probabilities rather than prices are the object. In practice V and σ are not directly observable; KMV-style implementations invert the equity formula and the equity-volatility relation to infer them from the traded stock.</p></div>}
      </section>

      <section id="spread" className="lab">
        <Heading number="02" title="The spread curve has a shape.">Quote the same firm's debt at every maturity and the spread over the risk-free rate traces a curve whose shape reports the leverage: rising for a safe firm, falling for a distressed one, humped in between. Try the three firms.</Heading>
        <div className="experiment">
          <aside className="controls">
            <p className="eyebrow">THREE FIRMS, SAME $100</p>
            <div className="button-stack">
              <button type="button" aria-pressed={face === 40} onClick={() => setFace(40)}>Safe — face $40</button>
              <button type="button" aria-pressed={face === 70} onClick={() => setFace(70)}>Moderate — face $70</button>
              <button type="button" aria-pressed={face === 110} onClick={() => setFace(110)}>Distressed — face $110</button>
            </div>
            <Slider id="face2" label="Debt face value D" value={face} min={20} max={160} step={5} display={v => `$${v}`} onChange={setFace} />
            <Slider id="vol2" label="Asset volatility σ" value={volatility} min={0.05} max={0.8} step={0.01} display={v => pct(v, 0)} onChange={setVolatility} />
            <Slider id="time2" label="Selected maturity T" value={time} min={0.25} max={15} step={0.25} display={v => `${v}y`} onChange={setTime} />
            <p className="small">Risk-free rate {pct(rate)} (Experiment 01). The marker is the debt priced in Experiment 01.</p>
          </aside>
          <div className="panel">
            <div className="stats">
              <Stat label={`SPREAD AT ${time}Y`}>{bp(m.spread)}</Stat>
              <Stat label="RISKY YIELD">{pct(m.yield, 2)}</Stat>
              <Stat label="RISKY VS RISK-FREE PRICE">{pct(m.debt / m.riskFreeDebt)}</Stat>
            </div>
            <SpreadChart params={params} time={time} />
            <p className="interpretation">{face <= 50
              ? "Safe firm: default needs a large fall, so short debt is nearly risk-free and the spread grows with maturity — more time, more chance to reach the face value from above. The curve only turns down at very long maturities, when discounting shrinks the quasi-debt ratio."
              : face >= 100
                ? "Distressed firm: the face value already exceeds the firm value, so near-term default is likely and short spreads are enormous. Longer debt gives the firm time to recover, so the spread falls with maturity — an inverted credit curve is a distress signal."
                : "Moderately levered: the spread rises as default becomes reachable, peaks, then falls as discounting and recovery dominate at long horizons. The hump is Merton's risk structure of interest rates in one picture."}</p>
          </div>
        </div>
        {advanced && <div className="advanced"><h3>The spread formula and its limits</h3>
          <div className="equations">
            <p>Spread s(T) = −(1/T)·ln[N(d<sub>2</sub>) + (1/d)·N(−d<sub>1</sub>)] = {bp(m.spread)} at T = {time}y</p>
          </div>
          <p>Two limits explain the shapes. As T → 0 with V &gt; D, d<sub>2</sub> → +∞ and the spread vanishes faster than any power of T — the model's famous failure to produce the positive short-maturity spreads seen in markets, because a diffusion cannot jump into default. As T → ∞ with r &gt; 0, d → 0 and the spread again tends to zero. Between the limits sits the hump; for V &lt; D the short end instead explodes, giving the downward-sloping distressed curve. Raising r lowers d and therefore lowers the spread at every maturity — a prediction later stochastic-rate models (Longstaff–Schwartz) keep.</p></div>}
      </section>

      <section id="default" className="lab">
        <Heading number="03" title="How many sigmas from default?">Distance-to-default measures the cushion between firm value and face value in units of asset volatility. It converts to a default probability — but which probability depends on the drift you believe, and pricing uses a different one from forecasting.</Heading>
        <div className="experiment">
          <aside className="controls">
            <p className="eyebrow">REAL-WORLD DRIFT</p>
            <Slider id="drift" label="Expected asset return μ" value={drift} min={-0.05} max={0.2} step={0.01} display={v => pct(v, 0)} onChange={setDrift} />
            <Slider id="vol3" label="Asset volatility σ" value={volatility} min={0.05} max={0.8} step={0.01} display={v => pct(v, 0)} onChange={setVolatility} />
            <Slider id="time3" label="Horizon T" value={time} min={0.25} max={15} step={0.25} display={v => `${v}y`} onChange={setTime} />
            <p className="small">Face ${face}, risk-free rate {pct(rate)}. Moving μ changes the physical bar only — prices and spreads do not move. Check Experiment 02.</p>
          </aside>
          <div className="panel">
            <div className="stats">
              <Stat label="DISTANCE TO DEFAULT">{m.distanceToDefault.toFixed(2)}σ</Stat>
              <Stat label="PHYSICAL PD">{pct(m.pdPhysical)}</Stat>
              <Stat label="RISK-NEUTRAL PD">{pct(m.pdRiskNeutral)}</Stat>
            </div>
            <ProbabilityChart pdPhysical={m.pdPhysical} pdRiskNeutral={m.pdRiskNeutral} />
            <p className="interpretation">The firm is {m.distanceToDefault.toFixed(2)} standard deviations from default over {time} years. {drift > rate
              ? `Because μ (${pct(drift, 0)}) exceeds r (${pct(rate)}), the real-world default chance (${pct(m.pdPhysical)}) is below the risk-neutral one (${pct(m.pdRiskNeutral)}) embedded in the ${bp(m.spread)} spread. The gap is the market price of default risk, not a disagreement about the firm.`
              : `With μ at or below r, the physical default chance meets or exceeds the risk-neutral one — the usual case is the reverse, which is why spreads overstate actuarial default risk.`}
              {m.recoveryRate !== null && <> If default happens, bondholders recover on average about {pct(m.recoveryRate, 0)} of face in this model — recovery is endogenous here, not an assumption.</>}</p>
          </div>
        </div>
        {advanced && <div className="advanced"><h3>What the model leaves out</h3>
          <div className="equations">
            <p>DD = [ln(V/D) + (μ − ½σ²)T] / (σ√T) = {m.distanceToDefault.toFixed(3)};&nbsp; PD<sub>physical</sub> = N(−DD);&nbsp; PD<sub>risk-neutral</sub> = N(−d<sub>2</sub>)</p>
          </div>
          <p>Default can occur only at maturity, when the single zero-coupon issue comes due: a firm can be worth less than D for years and still not default in this model. Black &amp; Cox (1976) repaired exactly that with a default barrier monitored continuously — default the first time firm value touches the barrier — which also lifts short-maturity spreads. Still missing: coupons and multiple seniorities, covenants, bankruptcy costs (here recovery is the whole remaining firm), stochastic rates and volatility, and jumps. Merton knew the list; the paper's claim is that even this stripped firm prices the risk structure — spreads as a function of leverage, volatility and maturity — from no-arbitrage alone.</p></div>}
      </section>

      <section className="knowledge">
        <div><p className="eyebrow">CHECK YOURSELF</p><h2>Volatility up, who gains?</h2>
          <p className="small">The firm's asset volatility rises, but its total value stays $100 and the debt face is unchanged. What happens to shareholders and bondholders?</p></div>
        <div>
          <div className="answers">
            {["Both gain — more upside", "Shareholders gain, bondholders lose", "Neither — V is unchanged"].map((text, i) =>
              <button key={text} type="button" aria-pressed={answer === i} onClick={() => setAnswer(i)}>{text}</button>)}
          </div>
          {answer !== null && <p className="answer-feedback">{answer === 1
            ? "Right. Equity is a call, so volatility raises its value; the $100 identity forces risky debt down and the spread up. Try the σ slider in Experiment 01 — that transfer is why covenants restrict risky projects."
            : "Not quite. Equity is a call on the firm, and calls gain from volatility. Since equity plus debt is fixed at $100, bondholders pay for the shareholders' gain: debt falls, the spread widens."}</p>}
        </div>
      </section>

      <section className="glossary"><dl>
        <div><dt>Structural model</dt><dd>Default is derived from the firm's asset value crossing its obligations, rather than assumed as an exogenous event.</dd></div>
        <div><dt>Quasi-debt ratio d</dt><dd>Discounted face over firm value, D·e<sup>−rT</sup>/V. With σ²T, it determines the spread.</dd></div>
        <div><dt>Distance to default</dt><dd>The log cushion ln(V/D), drift-adjusted, in units of σ√T. Its normal tail is the physical default probability.</dd></div>
        <div><dt>Default put</dt><dd>The put on firm value that bondholders are implicitly short; its price is the gap between risk-free and risky debt.</dd></div>
      </dl></section>
    </main>
    <PaperContinuation slug="merton-1974-corporate-debt" />
  </>;
}

createRoot(document.getElementById("root")).render(<App />);
