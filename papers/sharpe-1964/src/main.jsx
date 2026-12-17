import React, { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { ObservatoryNav, PaperContinuation } from "../../../shared/ObservatoryShell.jsx";
import {
  capmExpectedReturn, alpha as alphaOf, varianceDecomposition, diversifiedVariance,
  pricedAssets, marketSharpe, priceOfCovarianceRisk,
} from "./lib/capm.js";
import "./styles.css";

const storageKey = "sharpe-1964-observatory:depth";
function readDepth() { try { return localStorage.getItem(storageKey) === "advanced"; } catch { return false; } }
const pct = (x, d = 1) => `${(x * 100).toFixed(d)}%`;
const signedPct = (x, d = 2) => `${x >= 0 ? "+" : "−"}${Math.abs(x * 100).toFixed(d)}%`;

function Slider({ id, label, value, min, max, step, display, onChange }) {
  return <div className="control"><label htmlFor={id}>{label}<output htmlFor={id}>{display(value)}</output></label><input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={display(value)} onChange={e => onChange(Number(e.target.value))} /></div>;
}
function Stat({ label, children }) { return <div className="stat"><span>{label}</span><strong>{children}</strong></div>; }
function Heading({ number, title, children }) {
  return <div className="section-heading"><div><p className="eyebrow">EXPERIMENT {number}</p><h2>{title}</h2></div><p>{children}</p></div>;
}

// Security market line: expected return against beta. Sample assets sit off
// the line by their alpha; the selected asset's alpha is drawn as a segment.
function SmlChart({ riskFree, premium, beta, assetAlpha, assets }) {
  const box = { l: 58, r: 690, t: 28, b: 265 };
  const bMin = -0.5, bMax = 2.5;
  const required = capmExpectedReturn(riskFree, beta, premium);
  const observed = required + assetAlpha;
  const lo = Math.min(capmExpectedReturn(riskFree, bMin, premium), observed, riskFree) - 0.02;
  const hi = Math.max(capmExpectedReturn(riskFree, bMax, premium), observed, riskFree) + 0.02;
  const x = b => box.l + (b - bMin) / (bMax - bMin) * (box.r - box.l);
  const y = r => box.b - (r - lo) / (hi - lo) * (box.b - box.t);
  const ticks = [-0.5, 0, 0.5, 1, 1.5, 2, 2.5];
  return <figure className="chart"><svg viewBox="0 0 720 320" role="img" aria-labelledby="sml-title sml-desc">
    <title id="sml-title">Security market line</title>
    <desc id="sml-desc">Expected return rises linearly with beta, from the risk-free rate at beta zero through the market at beta one. The selected asset sits {assetAlpha === 0 ? "on" : assetAlpha > 0 ? "above" : "below"} the line by its alpha.</desc>
    {ticks.map(b => <g key={b}>
      <line className="grid" x1={x(b)} x2={x(b)} y1={box.t} y2={box.b} />
      <text x={x(b)} y="285" textAnchor="middle">{b.toFixed(1)}</text>
    </g>)}
    <line className="zero-line" x1={box.l} x2={box.r} y1={y(riskFree)} y2={y(riskFree)} />
    <text x={box.l - 8} y={y(riskFree) + 4} textAnchor="end">R<tspan baselineShift="sub">f</tspan></text>
    <path className="plot teal" d={`M${x(bMin)},${y(capmExpectedReturn(riskFree, bMin, premium))} L${x(bMax)},${y(capmExpectedReturn(riskFree, bMax, premium))}`} />
    {assets.map(a => <circle key={a.name} cx={x(a.beta)} cy={y(a.observedReturn)} r="5" className="chart-dot" opacity="0.55" />)}
    <line className="marker" x1={x(beta)} x2={x(beta)} y1={y(required)} y2={y(observed)} />
    <circle cx={x(beta)} cy={y(required)} r="6" className="chart-dot" />
    <circle cx={x(beta)} cy={y(observed)} r="7" fill="#a95532" stroke="#fffdf6" strokeWidth="2" />
    <text x={x(1)} y={y(capmExpectedReturn(riskFree, 1, premium)) - 12} textAnchor="middle">market (β = 1)</text>
    <text x="374" y="312" textAnchor="middle">beta β — responsiveness to the market</text>
    <text x={box.l} y="14">expected return</text>
  </svg><figcaption><div className="legend"><span><i className="teal" />Security market line: E[R] = R<sub>f</sub> + β × market premium</span><span><i className="rust" />Your asset (alpha = distance from the line)</span></div>
  <p>Faint dots are the illustrative assets of Experiment 03. In Sharpe's equilibrium every asset lies <em>on</em> the line — prices adjust until alpha is competed away.</p></figcaption></figure>;
}

function App() {
  const [advanced, setAdvanced] = useState(readDepth);
  const [riskFree, setRiskFree] = useState(0.03);
  const [premium, setPremium] = useState(0.06);
  const [beta, setBeta] = useState(1.25);
  const [assetAlpha, setAssetAlpha] = useState(0.01);
  const [marketVol, setMarketVol] = useState(0.18);
  const [idioVol, setIdioVol] = useState(0.25);
  const [nAssets, setNAssets] = useState(1);
  const [answer, setAnswer] = useState(null);

  const required = capmExpectedReturn(riskFree, beta, premium);
  const observed = required + assetAlpha;
  const decomp = useMemo(() => varianceDecomposition(beta, marketVol, idioVol), [beta, marketVol, idioVol]);
  const diversified = diversifiedVariance(beta, marketVol, idioVol, nAssets);
  const assets = useMemo(() => pricedAssets(riskFree, premium), [riskFree, premium]);

  const setDepth = next => { setAdvanced(next); try { localStorage.setItem(storageKey, next ? "advanced" : "foundation"); } catch { /* private mode */ } };

  return <>
    <a className="skip-link" href="#sml">Skip to the experiments</a>
    <ObservatoryNav />
    <main className="hw-main">
      <header className="hero">
        <p className="eyebrow">THE CAPM OBSERVATORY · 1964</p>
        <div className="hero-top"><span>WILLIAM F. SHARPE</span></div>
        <h1>Only beta<br /><em>gets paid.</em></h1>
        <div className="hero-bottom">
          <div>
            <p className="lede">Diversification can erase a stock's own risk for free, so the market refuses to pay for it. What remains priced is responsiveness to the market itself — beta — and expected return is a straight line in beta.</p>
            <p className="source-line">William F. Sharpe, “Capital Asset Prices: A Theory of Market Equilibrium under Conditions of Risk”, <em>The Journal of Finance</em> 19(3), 1964, pp. 425–442.<br />
            <a href="https://doi.org/10.1111/j.1540-6261.1964.tb02865.x">Original source (DOI) ↗</a> · <a href="/">Return to the paper library</a></p>
          </div>
          <div className="hero-seal" aria-hidden="true"><span>CAPM</span><b>β</b><span>E[R] = R<sub>f</sub> + β·PREMIUM</span></div>
        </div>
        <div className="chapter-row">
          <nav aria-label="Experiments">
            <a href="#sml">01 · Security market line</a>
            <a href="#decomposition">02 · Which risk is priced?</a>
            <a href="#alpha">03 · Alpha &amp; pricing errors</a>
          </nav>
          <div className="depth" role="group" aria-label="Reading depth">
            <button type="button" aria-pressed={!advanced} onClick={() => setDepth(false)}>Foundation</button>
            <button type="button" aria-pressed={advanced} onClick={() => setDepth(true)}>Advanced</button>
          </div>
        </div>
        <div className="assumptions"><b>Equilibrium, not a forecast.</b><span>One period, frictionless trading, everyone can borrow and lend at R<sub>f</sub>, and everyone agrees on expected returns and covariances. Sharpe asks what prices must look like if investors diversify optimally — the sliders move that equilibrium, they do not predict next year's return. Illustrative assets are labelled as such.</span></div>
      </header>

      <section id="sml" className="lab">
        <Heading number="01" title="One line prices everything.">Move beta, the risk-free rate and the market premium. The line always passes through (0, R<sub>f</sub>) and (1, E[R<sub>m</sub>]): two prices — the price of time and the price of risk — price every asset.</Heading>
        <div className="experiment">
          <aside className="controls">
            <p className="eyebrow">THE EQUILIBRIUM</p>
            <Slider id="beta" label="Asset beta β" value={beta} min={-0.5} max={2.5} step={0.05} display={v => v.toFixed(2)} onChange={setBeta} />
            <Slider id="premium" label="Market premium E[Rm] − Rf" value={premium} min={0} max={0.12} step={0.0025} display={v => pct(v)} onChange={setPremium} />
            <Slider id="rf" label="Risk-free rate Rf" value={riskFree} min={0} max={0.08} step={0.0025} display={v => pct(v)} onChange={setRiskFree} />
            <Slider id="alpha-slider" label="Asset alpha (off the line)" value={assetAlpha} min={-0.05} max={0.05} step={0.0025} display={v => signedPct(v)} onChange={setAssetAlpha} />
            <p className="small">β &lt; 1 defensive, β &gt; 1 aggressive, β &lt; 0 a hedge that pays off when the market falls — and can rationally earn less than R<sub>f</sub>.</p>
          </aside>
          <div className="panel">
            <div className="stats">
              <Stat label="CAPM REQUIRED RETURN">{pct(required)}</Stat>
              <Stat label="ASSET'S EXPECTED RETURN">{pct(observed)}</Stat>
              <Stat label="ALPHA">{signedPct(alphaOf(observed, riskFree, beta, premium))}</Stat>
            </div>
            <SmlChart riskFree={riskFree} premium={premium} beta={beta} assetAlpha={assetAlpha} assets={assets} />
            <p className="interpretation">{assetAlpha > 0.0001
              ? `Above the line by ${signedPct(assetAlpha)}: at this price the asset promises more than its beta requires. Investors bid it up — raising today's price lowers its expected return — until it lands on the line. That bidding is Sharpe's equilibrium mechanism.`
              : assetAlpha < -0.0001
                ? `Below the line by ${signedPct(assetAlpha)}: the asset promises less than its beta requires, so holders sell, its price falls and its expected return rises toward the line.`
                : "On the line: exactly the return its systematic risk commands. Sharpe's claim is that equilibrium prices put every asset here."}</p>
          </div>
        </div>
        {advanced && <div className="advanced"><h3>From Markowitz tangency to the security market line</h3>
          <div className="equations">
            <p>Capital market line (efficient portfolios): E[R<sub>p</sub>] = R<sub>f</sub> + [(E[R<sub>m</sub>] − R<sub>f</sub>) / σ<sub>m</sub>] · σ<sub>p</sub></p>
            <p>Security market line (every asset): E[R<sub>i</sub>] = R<sub>f</sub> + β<sub>i</sub>(E[R<sub>m</sub>] − R<sub>f</sub>),&nbsp; β<sub>i</sub> = Cov(R<sub>i</sub>, R<sub>m</sub>) / Var(R<sub>m</sub>)</p>
          </div>
          <p>Markowitz gives each investor an efficient frontier of risky portfolios. Add borrowing and lending at R<sub>f</sub> and the best attainable line from (0, R<sub>f</sub>) is tangent to the frontier: every investor holds the same tangency portfolio of risky assets, differing only in how much they lever or dilute it. In equilibrium that tangency portfolio must be the market portfolio — it is all the risky assets there are. Now perturb one asset's weight in the market portfolio: at the optimum, the marginal expected return per unit of marginal variance must be equal across assets, which forces E[R<sub>i</sub>] − R<sub>f</sub> = λ·Cov(R<sub>i</sub>, R<sub>m</sub>) with a single price of covariance risk λ = (E[R<sub>m</sub>] − R<sub>f</sub>)/Var(R<sub>m</sub>) = {priceOfCovarianceRisk(premium, marketVol * marketVol).toFixed(2)} at the current sliders (σ<sub>m</sub> from Experiment 02). Dividing by Var(R<sub>m</sub>) gives beta. Note the two lines price different things: the CML uses total σ and applies only to efficient portfolios; the SML uses beta and applies to every asset, efficient or not. The market's Sharpe ratio here is {marketSharpe(premium, marketVol).toFixed(2)} — the slope of the CML.</p></div>}
      </section>

      <section id="decomposition" className="lab">
        <Heading number="02" title="Most of a stock's risk is free to remove.">Split the asset's variance into the part that moves with the market and the part that does not. Only the first part is priced — crank up idiosyncratic volatility and watch the required return refuse to move.</Heading>
        <div className="experiment">
          <aside className="controls">
            <p className="eyebrow">RISK DECOMPOSITION</p>
            <Slider id="mvol" label="Market volatility σm" value={marketVol} min={0.05} max={0.40} step={0.01} display={v => pct(v, 0)} onChange={setMarketVol} />
            <Slider id="ivol" label="Idiosyncratic volatility σe" value={idioVol} min={0} max={0.60} step={0.01} display={v => pct(v, 0)} onChange={setIdioVol} />
            <Slider id="nassets" label="Holdings like this (equal weight)" value={nAssets} min={1} max={100} step={1} display={v => `${v}`} onChange={setNAssets} />
            <p className="small">Beta is {beta.toFixed(2)} from Experiment 01. Residuals are assumed mutually uncorrelated, so portfolio idiosyncratic variance falls as σ<sub>e</sub>²/N.</p>
          </aside>
          <div className="panel">
            <div className="stats">
              <Stat label="TOTAL VOLATILITY">{pct(decomp.totalVol)}</Stat>
              <Stat label="SYSTEMATIC SHARE (R²)">{pct(decomp.systematicShare, 0)}</Stat>
              <Stat label="CORRELATION WITH MARKET">{decomp.correlation.toFixed(2)}</Stat>
            </div>
            <div className="variance-bar" role="img" aria-label={`Systematic variance ${pct(decomp.systematicShare, 0)} of total, idiosyncratic ${pct(decomp.idiosyncraticShare, 0)}`}>
              <span className="sys" style={{ width: `${decomp.systematicShare * 100}%` }}>systematic β²σ<sub>m</sub>²</span>
              <span className="idio" style={{ width: `${decomp.idiosyncraticShare * 100}%` }}>idiosyncratic σ<sub>e</sub>²</span>
            </div>
            <div className="ensemble"><div><p className="eyebrow">DIVERSIFICATION</p><h3>{nAssets === 1 ? "One stock" : `${nAssets} stocks`} — what survives?</h3>
              <p>Portfolio volatility falls from {pct(decomp.totalVol)} (one holding) to {pct(diversified.totalVol)} with {nAssets} equal-weighted holdings, approaching the systematic floor |β|σ<sub>m</sub> = {pct(Math.abs(beta) * marketVol)}. The CAPM required return stays {pct(required)} throughout: the risk you diversified away was never paid for.</p></div>
              <table><thead><tr><th>Component</th><th>Variance</th><th>Share</th></tr></thead>
              <tbody>
                <tr><th>Systematic β²σ<sub>m</sub>²</th><td>{decomp.systematicVariance.toFixed(4)}</td><td>{pct(decomp.systematicShare, 0)}</td></tr>
                <tr><th>Idiosyncratic σ<sub>e</sub>²</th><td>{decomp.idiosyncraticVariance.toFixed(4)}</td><td>{pct(decomp.idiosyncraticShare, 0)}</td></tr>
                <tr><th>Total</th><td>{decomp.totalVariance.toFixed(4)}</td><td>100%</td></tr>
              </tbody></table>
            </div>
            <p className="interpretation">A typical single stock has R² well under a third against the market: most of its movement is its own story. Sharpe's insight is that this majority component commands no premium, because a diversified holder does not bear it.</p>
          </div>
        </div>
        {advanced && <div className="advanced"><h3>Beta is a regression coefficient</h3>
          <div className="equations"><p>R<sub>i</sub> − R<sub>f</sub> = α<sub>i</sub> + β<sub>i</sub>(R<sub>m</sub> − R<sub>f</sub>) + e<sub>i</sub>,&nbsp; Cov(e<sub>i</sub>, R<sub>m</sub>) = 0</p>
          <p>Var(R<sub>i</sub>) = β<sub>i</sub>²Var(R<sub>m</sub>) + Var(e<sub>i</sub>),&nbsp; β<sub>i</sub> = ρ<sub>im</sub>σ<sub>i</sub>/σ<sub>m</sub></p></div>
          <p>The decomposition is just the variance of a linear projection: beta is the OLS slope of the asset's excess return on the market's, alpha the intercept, and R² the systematic share above. CAPM is the equilibrium statement that the intercept is zero for every asset when the true market portfolio is the regressor. That last clause is where the trouble starts — see Experiment 03.</p></div>}
      </section>

      <section id="alpha" className="lab">
        <Heading number="03" title="Alpha is a pricing error.">Six illustrative assets at the current R<sub>f</sub> and premium. CAPM says the alpha column should be zero for all of them; nonzero alpha is either mispricing, a wrong beta, or a wrong model.</Heading>
        <div className="experiment">
          <aside className="controls">
            <p className="eyebrow">PRICING ERRORS</p>
            <Slider id="premium2" label="Market premium" value={premium} min={0} max={0.12} step={0.0025} display={v => pct(v)} onChange={setPremium} />
            <Slider id="rf2" label="Risk-free rate Rf" value={riskFree} min={0} max={0.08} step={0.0025} display={v => pct(v)} onChange={setRiskFree} />
            <p className="small">Illustrative assets with preset alphas — not real securities. Changing the premium rotates the SML; alphas (distances from it) are preset, required returns move.</p>
          </aside>
          <div className="panel">
            <div className="ensemble" style={{ marginTop: 0, borderTop: 0 }}>
              <div><p className="eyebrow">READING THE TABLE</p><h3>Required vs promised</h3>
              <p>The market itself sits on the line by construction (β = 1, α = 0). The gold-like hedge earns near or below R<sub>f</sub> despite {pct(0.18, 0)} idiosyncratic volatility — insurance is valuable, so it is expensive, so its expected return is low.</p></div>
              <table><thead><tr><th>Asset</th><th>β</th><th>Required</th><th>Expected</th><th>α</th></tr></thead>
              <tbody>{assets.map(a => <tr key={a.name}>
                <th>{a.name}</th><td>{a.beta.toFixed(2)}</td><td>{pct(a.requiredReturn)}</td>
                <td>{pct(a.observedReturn)}</td><td>{signedPct(a.pricingError)}</td></tr>)}
              </tbody></table>
            </div>
            <p className="interpretation">Every empirical CAPM test is a hunt for this alpha column. Persistent nonzero alphas — for small stocks, value stocks, low-beta stocks — are the anomalies that later multi-factor models were built to absorb.</p>
          </div>
        </div>
        {advanced && <div className="advanced"><h3>Assumptions, and Roll's critique</h3>
          <p>Sharpe's equilibrium needs: mean-variance investors with homogeneous expectations; a single period; frictionless markets with unlimited borrowing and lending at one R<sub>f</sub>; no taxes or transaction costs; assets infinitely divisible and in fixed supply. Relaxations (zero-beta CAPM, intertemporal and consumption CAPM) each buy realism at the price of extra terms.</p>
          <p>Richard Roll's 1977 critique is sharper: the “market portfolio” in the theory is <em>all</em> wealth — listed shares, bonds, real estate, human capital — and is unobservable. Any test replaces it with a proxy index, so a rejection may only show the proxy is not mean-variance efficient, and an acceptance may be an artefact of the proxy. CAPM tests are therefore joint tests of the model and the proxy's efficiency, and the theory's exact form is, in Roll's phrase, untestable. The model survives anyway as the profession's default language for cost of capital — beta, alpha and the security market line are how mispricing is stated, even by CAPM's critics.</p></div>}
      </section>

      <section className="knowledge">
        <div><p className="eyebrow">CHECK YOURSELF</p><h2>Twice the volatility, same beta?</h2>
          <p className="small">Two stocks both have β = 1.0. One has total volatility 20%, the other 45% because of firm-specific news. What does CAPM say about their expected returns?</p></div>
        <div>
          <div className="answers">
            {["The 45% stock must earn more", "Both earn the market return", "The 45% stock earns less"].map((text, i) =>
              <button key={text} type="button" aria-pressed={answer === i} onClick={() => setAnswer(i)}>{text}</button>)}
          </div>
          {answer !== null && <p className="answer-feedback">{answer === 1
            ? "Right. Same beta, same point on the security market line. The extra volatility is idiosyncratic — diversifiable, and therefore unpaid."
            : "Not in Sharpe's equilibrium. Expected return is priced by beta alone; the extra firm-specific volatility can be diversified away for free, so it earns no premium."}</p>}
        </div>
      </section>

      <section className="glossary"><dl>
        <div><dt>Beta β</dt><dd>Cov(R<sub>i</sub>, R<sub>m</sub>)/Var(R<sub>m</sub>): how much the asset moves when the market moves 1%.</dd></div>
        <div><dt>Security market line</dt><dd>Expected return against beta. Every asset lies on it in equilibrium.</dd></div>
        <div><dt>Systematic risk</dt><dd>The β²σ<sub>m</sub>² part of variance, shared with the market. The only risk that is priced.</dd></div>
        <div><dt>Alpha α</dt><dd>Expected return minus the CAPM-required return: the pricing error, or the skill.</dd></div>
      </dl></section>
    </main>
    <PaperContinuation slug="sharpe-1964" />
  </>;
}

createRoot(document.getElementById("root")).render(<App />);
